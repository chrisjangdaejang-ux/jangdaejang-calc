/* 집예보 '고민 해결 길잡이' 공통 로직 — 화면 없음. 화면(assets/guide.js·solve/)·테스트(tools/guide-test.js)가 함께 써요. 브라우저 window.JDJ_GUIDE_CORE, node require 둘 다.
   - 대화형 답변(AI)을 쓰지 않아요. 고민 문장 → 규칙(낱말 사전 assets/guide/lexicon.json + 시나리오 assets/guide/scenarios.json)으로 고민 종류를 고르고,
     2~4개 짧은 질문 → 집예보에 이미 있는 계산 엔진(대출 assets/loan-core.js · 세금 tax/tax-engine.js · 전세보증 assets/hug-core.js · 청약 chungyak/cy-engine.js ·
     조정대상지역 tax/adjusted-areas.js)으로 그 사람 조건의 숫자를 계산해 해법 카드를 만들어요.
   - 숫자는 계산 결과·공개 자료 값·법령에 적힌 값만 써요(지어낸 숫자 없음). 법령 숫자는 출처(src)를 붙이고, 확실하지 않은 내용은 '확인 필요'로 표시해요.
   - 매수·매도 권유를 하지 않아요: 점수·과거 성적은 '참고'로만, '사세요·파세요' 같은 결론을 쓰지 않아요(tools/guide-test.js 가 검사).
   - 세금·법률·대출 구체 판단은 일반 정보 + 자격 있는 전문가 연결(세금 = 세무사, 등기·법률 = 법무사, 대출 = 대출상담사)로 마무리해요.
   - 금액은 이 기기 안에서만 계산해요. 서버로 보내는 것은 '못 알아들은 문장'(개인정보 가림 mask 를 거친 뒤)뿐이에요.
   window.JDJ_GUIDE_CORE = { norm, extract, classify, pending, solve, mask, won, pct, fill, nextFor, BAD } */
(function (root) {
  'use strict';
  const XEST = () => root.JDJ_EXPEST || (typeof require === 'function' ? (() => { try { return require('../tax/exp-estimate.js'); } catch (e) { return null; } })() : null);
  const expOf = a => a.exp != null ? +a.exp * 1e4 : (a.acqp > 0 && XEST() ? Math.round(XEST().estimate(a.acqp, a.acq).total) * 1e4 : 0);   // 양도세 필요경비(원) — 공용 추정(대표 12/24)

  const RX_PUNCT = /[?!？！.,，、·・/|&+~"'“”‘’()\[\]{}<>:;…\-_=*#@^]/g;

  /* ---------- 금액·숫자 글자 ---------- */
  /** 만원 → '3억 2,500만 원' */
  function won(man) {
    if (man == null || !isFinite(man)) return '';
    const neg = man < 0; let v = Math.round(Math.abs(man));
    const e = Math.floor(v / 10000), m = v % 10000;
    const s = (e ? e.toLocaleString('ko-KR') + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString('ko-KR') + '만' : '') + (v === 0 ? '0원' : ' 원');   // 0이면 '0원'(띄어 쓰지 않음)
    return (neg ? '−' : '') + s;
  }
  /** 원 → 만원 반올림 글자 */
  const wonW = w => won(Math.round((+w || 0) / 10000));
  const pct = (r, d) => (Math.round(r * Math.pow(10, 2 + (d || 0))) / Math.pow(10, d || 0)).toLocaleString('ko-KR') + '%';
  const ko = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${+m[1]}년 ${+m[2]}월 ${+m[3]}일` : ''; };
  const dayT = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const isoOf = t => { const d = new Date(t); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };
  const addD = (iso, n) => isoOf(dayT(iso) + n * 864e5);
  /** 말일 보정 없이 달 더하기(응당일 없는 달은 그 달 말일) — 법령 기간 계산(민법 제160조)과 같은 방식 */
  function addM(iso, n) {
    const y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n, d = +iso.slice(8, 10);
    const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12, last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
    return `${yy}-${String(mm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
  }
  const addY = (iso, n) => addM(iso, n * 12);
  const diffD = (a, b) => Math.round((dayT(b) - dayT(a)) / 864e5);
  const okDate = v => /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(v || ''));
  /* 실제로 산 기간(rs) 말: 'none'(안 살았음) · 'acq'(산 날부터 쭉 살았음) · ''(모름) */
  const rsWord = flat => /(안살|살지않|살진않|거주안|거주하지않|실거주안|세를줬|세줬|전세줬|월세줬|임대줬|세입자가살|전세놓|월세놓|전세를놓|월세를놓)/.test(flat) ? 'none'
    : /(쭉살|계속살|줄곧살|산날부터살|사자마자살|입주해서살|실거주중|들어가살고|지금살고|살고있)/.test(flat) ? 'acq' : '';
  /* '이 집 하나'·'1주택'·'한 채'(우리 세대 집이 하나) — 띄어쓰기 없앤 글에서 */
  const ONE_RX = /(1세대1주택|일세대일주택|이집하나|집은이거하나|한채뿐|이것만|1주택|한채(있|가지|갖|보유|뿐|인|이|예|요|$)|집(이|은)?하나(있|뿐|가지|갖|인|예|요|$)|집한채|1채(있|가지|갖|보유|뿐|인|예|요|$))/;
  /* 실제로 산 햇수('10년 살다가 세 줬어요'·'5년 살았어요'·'거주 7년') → { y, left(지금은 안 삶) } · 없으면 null (내 비서 300문항 채점 — 그전엔 '세 줬어요'만 보고 실거주 0년으로 계산) */
  function rsYears(raw) {
    const t = String(raw || ''), f = t.replace(/\s/g, '');
    const m = /(\d{1,2})\s*년\s*(?:동안|간|정도|쯤|가량|넘게|이상|째)?\s*(?:을|를)?\s*(?:살았|살다|살고|살아|거주|실거주|살았던|살았고|살았어|살았는데)/.exec(t) || /(?:거주|실거주|살았던\s*기간|산\s*기간)\s*(?:기간)?\s*(?:은|는|이|가)?\s*(\d{1,2})\s*년/.exec(t);
    if (!m) return null;
    const y = +m[1]; if (!(y >= 0 && y <= 60)) return null;
    const left = /(살다가|살다|세줬|세를줬|전세줬|월세줬|세주|임대줬|이사|나왔|지금은|현재는|세입자)/.test(f) && !/(지금도살|계속살|아직살|지금살고있)/.test(f);
    return { y, left };
  }
  /** 전입일: 'acq' 면 산 날, 날짜면 그날, 'none'·모름이면 null */
  const rsDate = a => a && a.rs === 'acq' ? (okDate(a.acq) ? a.acq : null) : a && okDate(a.rs) ? a.rs : null;
  const todayKst = () => { const d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 10); };

  /* ---------- 문장 다듬기 ---------- */
  /** 소문자·문장부호 빼기·띄어쓰기 없앤 글(hay) + 사전으로 더한 바른 말 */
  function norm(text, lex) {
    const raw = String(text || '').toLowerCase().replace(RX_PUNCT, ' ').replace(/\s+/g, ' ').trim();
    let flat = raw.replace(/\s/g, '');
    const add = [];
    for (const [from, to] of ((lex && lex.syn) || [])) if (flat.indexOf(from) >= 0 && add.indexOf(to) < 0) add.push(to);
    /* 'A 팔고 B 사는 건 어떨까' — 팔고와 사 사이에 단지 이름이 끼어도 갈아타기로(대표 실사용 12/4 18:34) */
    if (!/언제팔고/.test(flat) && /팔고(?!나서|다른|난|면|무엇|뭘|뭐)[^|]{0,40}?(사는|살까|사면|사려|사도|사고싶|사야|살지|매수|갈아|옮겨|이사)/.test(flat) && add.indexOf('팔고사') < 0) add.push('팔고사');
    /* '매각한 다음에 ○○로 이사'·'처분하고 신축으로 이전'·'매도하고 ○○를 구입' — 판다는 말을 한자어로 해도 갈아타기로(ChatGPT 사용자 질문 v2 12/5)
       'A에서 B로 옮기면' — 단지·동네를 옮기는 말도 갈아타기. '언제'·'순서'(여러 채 정리)·'세금'만 묻는 말은 건드리지 않음 */
    if (add.indexOf('팔고사') < 0 && !/언제|순서|어느집|먼저정리/.test(flat)
      && (/(매각|처분|매도)(하고|한다음|한뒤|한후|후|해서|하고서)[^|]{0,40}?(구입|매수|매입|이사|옮기|옮겨|이전|사는|사려|살까|사면|사고싶)/.test(flat)
        || /[가-힣]{2,}에서[^|]{1,20}?로(옮기|옮겨|갈아타|이사가면|이사하면)/.test(flat))) add.push('팔고사');
    return { raw, flat, hay: flat + '|' + add.join('|') };
  }

  /* ---------- 문장에서 값 뽑기 ---------- */
  /** '3억 5천', '3억5000만', '7천만', '2500만 원', '12억' → 만원. 위치(idx)도 돌려줌 */
  /* '공시가 20억 65세' 의 65 는 나이 — 억 뒤 숫자가 세·살·년·평·채 등 단위로 끝나면 금액에 붙이지 않음(2026-12-05 혼합 비서 종부세 점검) */
  /* 한글 숫자(돈 말 바로 뒤만 — '연봉 칠천'·'공시가 십오억'): 지역 이름('이천')을 금액으로 읽지 않게 앞말을 봐요 */
  const HN = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
  function hanNum(w) { let tot = 0, cur = 0; for (const ch of w) { if (HN[ch]) cur = HN[ch]; else if (ch === '십') { tot += (cur || 1) * 10; cur = 0; } else if (ch === '백') { tot += (cur || 1) * 100; cur = 0; } else return NaN; } return tot + cur; }
  const MONEY_CUE = /(연봉|연소득|소득|월급|현금|예산|자금|보증금|전세금|전세|월세|공시가격?|공시가|시세|집값|매매가|가격|대출|억짜리|원리금|상환액|상환금|이자)\s*(은|는|이|가|이요|도)?\s*$/;
  /* 한글 숫자 금액만 짧게 답한 말('육백만원이요'·'사천만 원'·'칠억') — 앞에 돈 말이 없어도 금액(engine PR #298 교차 검증: 되물은 원리금에 '육백만원'이 메뉴로 빠지던 것) */
  const HAN_MONEY_ONLY = /^\s*(?:[일이삼사오육칠팔구십백천억만]+\s*)+원?\s*(?:이요|이에요|예요|요|입니다|정도(?:요|예요)?|쯤(?:이요|요)?)?[.!]?\s*$/;
  function moneys(raw) {
    /* 12/22 운영 재시험 S01: '임야 3천평'·'1만평'의 3천·1만은 넓이(평)라 금액 아님('3,000만 원이라는 가격'으로 말하던 것) */
    /* '3,000,000,000원'·'700000000원'처럼 원 단위로 적은 금액도(내 비서 300문항 채점 — 대표 12/5 숫자 표기 변형) · '20억 1주택'의 1은 금액이 아님(1천만으로 읽던 오류)
       '3천5백'(3,500만) · 돈 말 뒤 한글 숫자 '칠천'·'십오억' */
    const out = [], re = /(\d+(?:\.\d+)?)\s*억(?:\s*(\d+(?:,\d{3})*)(?![,.\d])\s*(천만|천|백만|백|만)?(?!\s*(?:세|살|년|개월|평|채|㎡|층|%|번|명|호|동|주택|가구|단지|차|월|일)))?|(\d+)\s*천\s*(\d)\s*백(?:\s*만)?\s*원?|(\d+(?:,\d{3})*(?:\.\d+)?)\s*(천만|천|백만|만)(?!\s*(?:평|㎡|제곱|평방|세대|가구|명|채|호실|그루))\s*원?|(\d{1,3}(?:,\d{3}){2,}|\d{7,})\s*원|([일이삼사오육칠팔구십백]+)\s*(억|천만|천|백만|만(?=\s*원|\s*$|\s*(?:이요|이에요|예요|요|정도|쯤)))(?:\s*([일이삼사오육칠팔구]?)\s*(천|백)\s*만?)?/g;
    let m;
    while ((m = re.exec(raw))) {
      let v;
      if (m[1] != null) {
        v = parseFloat(m[1]) * 10000;
        if (m[2]) { const n = parseFloat(m[2].replace(/,/g, '')); v += m[3] === '천' || m[3] === '천만' ? n * 1000 : m[3] === '백' || m[3] === '백만' ? n * 100 : (n < 10 && !m[3] ? n * 1000 : n); }
      } else if (m[4] != null) {
        v = +m[4] * 1000 + +m[5] * 100;
      } else if (m[8] != null) {
        v = parseFloat(m[8].replace(/,/g, '')) / 10000;
      } else if (m[9] != null) {
        /* 한글 숫자 + 억('사억 삼천만 원 예산'·'삼억이면'·'이억 안쪽')은 앞에 돈 말이 없어도 금액 — 음성 입력에서 흔함(12/16 03:08 시험: '사억 삼천만 원 예산으로'를 못 읽어 budget_search·future_plans 금액이 '지어낸 값'으로 막힘 6번).
           붙은 낱말('기억'·'추억')·'억울·억제' 같은 말은 빼요: 앞 글자가 한글이 아니고, 숫자와 억 사이 띄어쓰기 없고, 억 뒤가 다른 낱말로 이어지지 않을 때만 */
        const hanEok = m[10] === '억' && !/[가-힣]$/.test(raw.slice(Math.max(0, m.index - 1), m.index)) && /^[일이삼사오육칠팔구십백]+억/.test(m[0]) && !/^(?:울|압|제|측|양|지|척|새|센|세|만금)/.test(raw.slice(m.index + m[9].length + 1));
        if (!hanEok && !MONEY_CUE.test(raw.slice(Math.max(0, m.index - 8), m.index)) && !HAN_MONEY_ONLY.test(raw)) continue;
        const n = hanNum(m[9]); if (!(n > 0)) continue;
        v = m[10] === '억' ? n * 10000 : m[10] === '백만' ? n * 100 : m[10] === '만' ? n : n * 1000;
        if (m[12]) v += (m[11] ? HN[m[11]] : 1) * (m[12] === '천' ? 1000 : 100);
      } else {
        const n = parseFloat(m[6].replace(/,/g, '')), u = m[7];
        v = u === '천만' || u === '천' ? n * 1000 : u === '백만' ? n * 100 : n;
      }
      if (v > 0 && v < 10000000) out.push({ v: Math.round(v), i: m.index, s: m[0] });
    }
    return out;
  }
  /** 말로 한 금액 바로잡기(대표 12/26 09:38 — 음성 입력에서 '2억'이 '이옥'으로 들어가 금액을 못 읽고 앞 대화의 12억으로 찾던 것):
      한글 숫자 + 억(이억·십이억)과 소리 비슷한 오인식(이옥·오옥·삼엌) → 2억·12억, '삼억 오천' → '3억 5천', '오천만' → '5천만'.
      앞이 한글이 아닐 때만(기억·추억·사옥 이전 같은 말은 그대로), 지역 이름 '이천'·'사천'처럼 만·억이 없는 말은 건드리지 않음 → { text, fixes:[{from,to}] } */
  const SP_AFTER_EOK = /^(?=\s*[일이삼사오육칠팔구]?\s*천|\s*원|으로|로|에|짜리|이하|이내|미만|이상|안쪽|안팎|대|정도|쯤|까지|선|내외|이면|면(?=\s|$|[,.!?])|이요|이에요|예요|요|이고|하고|이랑|을|은|는|이|도|만|$|[\s,.!?~])/;
  const SP_AFTER_OK = /^\s*(?:[일이삼사오육칠팔구]?\s*천|원|으로|짜리|이하|이내|미만|안쪽|안팎|대(?![가-힣])|정도|쯤|까지|선(?![가-힣])|내외|(?:예산|가지고|갖고|들고|있|에|로)\s*(?:살|사|구|매|전세|월세)|에\s*(?:나왔|나온|내놓|팔|샀|산|팔면|사면|팔았|샀는|매물)|이면|이야|인데|짜리|이에요|$|[,.!?~])/;   // '이옥에 나왔는데'(s001 매물 값 — ChatGPT 12/26)
  function spokenFix(text) {
    const s = String(text == null ? '' : text), fixes = [];
    let out = s.replace(/(^|[^가-힣])([일이삼사오육칠팔구십백]{1,4})\s?(옥|엌|억)/g, (m0, pre, num, unit, off, all) => {
      const n = hanNum(num); if (!(n > 0) || n > 9999) return m0;
      const rest = all.slice(off + m0.length);
      if (unit === '억' ? !SP_AFTER_EOK.test(rest) : !SP_AFTER_OK.test(rest) || (num === '사' && !/^\s*(?:원|짜리|이하|이내|미만|안쪽|대(?![가-힣])|정도|쯤|까지)/.test(rest))) return m0;
      fixes.push({ from: num + unit, to: n + '억' }); return pre + n + '억';
    });
    out = out.replace(/(\d+억)\s*([일이삼사오육칠팔구])\s*천(\s*만)?/g, (m0, eok, d, man) => { const to = `${eok} ${HN[d]}천${man ? '만' : ''}`; fixes.push({ from: m0.trim(), to }); return to; });
    out = out.replace(/(^|[^가-힣])([일이삼사오육칠팔구])\s*천\s*만/g, (m0, pre, d) => { fixes.push({ from: m0.slice(pre.length).trim(), to: HN[d] + '천만' }); return pre + HN[d] + '천만'; });
    /* 받아쓰기 '이하' → '이야'(대표 지인 12/27 아이폰 음성 '성북동 10억 이하 빌라'가 '성북동 10억이야 빌라' — 예산 조건이 아니라 '10억'으로 읽혀 대출 계산으로 답함):
       숫자+억(+천·만) 바로 뒤 '이야' 다음에 부동산 종류·거래 말이 올 때만 '이하'로 */
    out = out.replace(/(\d[\d,.]*\s*억(?:\s*\d[\d,]*\s*(?:천|만)(?:\s*만)?)?)\s*이야(?=\s*(?:짜리\s*)?(?:빌라|아파트|오피스텔|단독|다가구|다세대|연립|주택|집|원룸|투룸|쓰리룸|상가|건물|꼬마\s*빌딩|땅|토지|공장|창고|매물|매매|전세|월세|분양권|입주권))/g, (m0, amt) => { fixes.push({ from: m0.trim(), to: amt.trim() + ' 이하' }); return amt.trim() + ' 이하'; });
    return { text: out, fixes };
  }
  /** 오타 후보 안내(engine #367 MX035 '아파트 세전 알아보고' — 전세 오타): 고객 글은 그대로 두고(ChatGPT #906 교차 검증 — '세전'은 맞는 낱말이라 글을 바꾸면 세금 질문이 전세로 바뀜),
      AI 에게 '오타일 수 있음'만 알려 AI 가 문맥으로 판단·모호하면 한 번 확인하게. 집 종류 말 바로 뒤 '세전'·'세 전'일 때만 */
  function typoHint(text) {
    const m = /(아파트|빌라|오피스텔|원룸|투룸|쓰리룸|다세대|연립|다가구|단독\s*주택|단독|주택|집)\s*세\s?전/.exec(String(text || ''));
    return m ? `<오타 후보> 사용자 글의 '${m[0]}'은 '${m[1]} 전세'를 잘못 친 것일 수 있어요. 집을 찾거나 고르는 말이면 전세로 보고 답 첫 줄에 '전세로 이해했어요'라고 밝히세요. 세금(세후·세율·순이익·세금 떼기 전 금액)을 묻는 말이거나 전세를 부정하면 원래 뜻(세금 떼기 전)으로 보세요. 어느 쪽인지 모호하면 도구를 부르기 전에 한 번만 물으세요.` : '';
  }
  /** 금액 앞뒤 말로 어떤 금액인지: 연소득·보증금·월세·현금·공시가격·산 값·팔 값·집값 */
  function moneyRole(raw, m) {
    const before = raw.slice(Math.max(0, m.i - 14), m.i).replace(/\s/g, '').replace(/예산(?=[군읍])/g, '') /* '충남 예산군 6억 아파트'의 예산은 지역 이름 */, after = raw.slice(m.i + m.s.length, m.i + m.s.length + 8).replace(/\s/g, '');
    if (/월세보증금\S{0,2}$/.test(before) || /(반전세|월세)\S{0,3}보증금\S{0,2}$/.test(before)) return 'wdep';
    /* '기존 신용대출이 5천만 원 있어'의 5천만 원은 갚아야 할 대출 잔액(dbal) — 현금으로 읽어 버리던 것(engine #174 B9, PR #243) */
    /* '기존 대출 1년 원리금은 600만 원'·'연간 상환액 600만'의 600만 원은 1년에 갚는 돈(debt) — 집값으로 읽어 '600만 원 집이면 대출 420만 원'을 보여 주던 것(engine #174, ChatGPT PR #245) */
    /* calc #385 H1(ChatGPT 12/20 03:33): '기존 대출 월 납입액 50만'·'매달 50만 원씩 갚고 있어요'는 기존 대출의 매달 납입액(debtMon — 1년 원리금 = ×12) — 집값으로 읽던 것.
       역할 판정은 asst-deal-scope.js payRole 과 같은 낱말(상담 카드·규칙 안내·AI 도구 인자가 같은 표) */
    /* 새 대출에 감당할 월 상환액('새 대출은 월 150만까지 감당')은 기존 대출 부담도 집값도 아님(payCap — asst-deal-scope capRole 과 같은 말) */
    { const af3 = raw.slice(m.i + m.s.length, m.i + m.s.length + 20).replace(/\s/g, '');
      if (!/(월세|관리비|차임|임대료|보증금|연봉|월급|소득)(은|는|이|가)?$/.test(before) && (/^(원)?(정도|쯤|가량)?(까지|씩)?(는|은|도|이면|면)?(감당|갚을수|낼수|낼만|상환가능|부담가능|갚아도|낼게|갚을게|괜찮)/.test(af3) || /(새대출|신규대출|새로빌릴|새로받을|새로받는|추가대출)(은|는|이|가|도|로|으로)?(월|매달|매월|한달에?)?$/.test(before))) return 'payCap'; }
    if (!/(월세|관리비|차임|임대료)\S{0,1}$/.test(before)) {
      const PAYB = /(원리금|상환액|상환금|납입액|납입금|납부액|월부금|갚는돈|갚는금액|갚는게)(은|는|이|가|도|으로|로|이랑|합계|합쳐서?)?(연|1년에?|일년에?|한해에?|매년|연간|월|매월|매달|한달에?|달마다)?\S{0,1}$/.test(before);
      const af2 = raw.slice(m.i + m.s.length, m.i + m.s.length + 20).replace(/\s/g, '');
      const PAYA = /^(원)?(정도|쯤|가량)?(씩)?(을|를)?(매달|매월|한달에?|1년에?|일년에?|연간|매년)?(갚고|갚는중|갚아요|갚습니다|상환하고|상환중|상환해요|납입하고|납입중|납입해요)/.test(af2) || (/(대출|빚|주담대|원리금)/.test(before) && /^(원)?(정도|쯤)?씩?(이|가)?(매달|매월)?(나가|빠져)/.test(af2));
      if (PAYB || PAYA) {
        /* '월 상환액 150만 원이면 얼마 빌릴 수 있어요?' — 이미 있는 대출 말 없이 감당할 상환액을 묻는 말은 기존 대출 부담이 아님(payCap — 어느 칸에도 넣지 않음) */
        if (/(빌릴수|빌려|받을수|얼마까지|감당|이하로|이내로|이면얼마|면얼마|정도면|갚을수|낼수)/.test(raw.replace(/\s/g, '')) && !/(기존|다른대출|현재|이미|남은|남아|받은대출|쓰고있|갚고있|갚는중|내고있|나가고있|나가요|나가는|상환중|납입중|원리금(이|은)|납입액(이|은)|상환액(이|은))/.test(raw.replace(/\s/g, ''))) return 'payCap';
        const p = before.slice(-12).replace(/월세|월급/g, '');
        if (/(매월|매달|한달|달마다|월$|월(원리금|상환|납입|납부|부금|갚))/.test(p) || /^(원)?(정도|쯤)?씩?(을|를)?(매달|매월|한달)/.test(af2)) return 'debtMon';
        if (/(연간|1년|일년|매년|한해|연(원리금|상환))/.test(p)) return 'debt';
        if (!PAYB && m.v >= 5000) return 'dbal';   // '대출 2억 갚고 있어요' — 한 해에 갚는 돈이 아니라 대출 잔액
        return /(납입액|납입금|납부액|월부금)/.test(before) ? 'debtMon' : 'debt';
      }
    }
    /* '그중 전세대출 잔액은 3억 5천' — 보증금을 돌려받을 때 먼저 갚는 전세대출(jloan). 보증금 전부를 쓸 돈으로 보면 최대 집값이 부풀어요(engine #174 PR #281 확인 중 발견: 7억 + 1억 = 8억으로 13억 3,700만 원) */
    if (/(전세대출|전세자금대출|전세자금|버팀목|전세론)(이|은|는|도|잔액|잔금)?(이|은|는|도)?\S{0,1}$/.test(before) && !/원리금/.test(before)) return 'jloan';
    if (/(신용대출|마이너스통장|마통|기존대출|다른대출|대출잔액|남은대출|학자금대출|빚)(이|은|는|도|이가|잔액)?\S{0,1}$/.test(before) && !/원리금/.test(before)) return 'dbal';
    if (/(대출|빚|마통|마이너스통장)(이|은|는|도)?(아직)?(남은게|남은거|남은돈|남은금액|남은건|잔액이|잔액은)$/.test(before) && !/원리금/.test(before)) return 'dbal';   // '신용대출 남은 게 3천만 원'(calc #385 — 집값으로 읽던 것)
    /* 빌리는 돈(nloan): '대출 3억 받아서 30년 갚을 때 월 얼마'·'주담대 2억 5천'·'대출금 3억 집값 5억'의 3억은 집값이 아님 — 집값으로 읽어 '3억 원 집이면 담보 상한 2억 1,000만 원'을 보여 주던 것(#982 L20-11).
       이미 있는 대출이면('대출 2억 남았어·있어') 잔액(dbal). 금액 바로 뒤가 집이면('대출 6억 집') 집값 그대로 */
    { const af4 = raw.slice(m.i + m.s.length, m.i + m.s.length + 14).replace(/\s/g, ''), house = /^(원)?(짜리|(?:집|아파트|주택|빌라|오피스텔|상가|건물|매물)(?!값|가격|시세))/.test(af4);
      const out0 = /^(원)?(은|는|도|정도는?|까지는?)?(빼고(봐|계산|생각|보|해|알려|따져)|빼줘|빼주|제외|계산에서빼|넣지말|치지말|포함하지말|포함안)/.test(raw.slice(m.i + m.s.length, m.i + m.s.length + 16).replace(/\s/g, ''));   // '대출 5천은 제외하고' — 빼 달라는 말이 먼저(아래 excl)
      const lb = !house && !out0 && !/(원리금|이자|상환액|납입액)/.test(before) && /(대출|대출금|대출금액|대출원금|대출한도|주담대|융자|융자금)(은|는|이|가|도|을|를|로|으로)?(총|약|딱|한|최대|대략)?$/.test(before);
      /* 이미 받은 대출('주담대 2억을 받은 상태'·'대출 3억 받았는데'·'2억 빌렸어요'·'갚고 있어요')은 잔액(dbal). '받았을 때·받았다면'(가정)은 새로 빌릴 돈 */
      const af5 = raw.slice(m.i + m.s.length, m.i + m.s.length + 24).replace(/\s/g, '').replace(/^(대출|주담대|융자)/, ''), had = !/^(원)?(정도|쯤)?(을|를)?(더)?(받았|빌렸|받은|빌린)(을때|을경우|다면|다고치|다치|다고하|으면)/.test(af5)
        && /^(원)?(정도|쯤|가량)?(이|가|은|도|을|를)?(이미|벌써|작년에|재작년에|전에|예전에)?(있|남았|남은|남아|받았|빌렸|(받은|빌린)(상태|게|것|거|적|지|채|돈|대출)|받아(놨|놓|뒀|둔|둬)|빌려(놨|놓|뒀|둔|썼)|(받고|쓰고|갚고|상환하고|내고)있|갚는중|상환중|실행했|실행됐|실행된|나갔|나가있)/.test(af5);
      if (lb) return had ? 'dbal' : 'nloan';
      if (!house && !out0 && had && /^(원)?(정도|쯤)?(을|를)?(이미|벌써)?(대출|주담대|융자|빌렸|빌린|빌려)/.test(raw.slice(m.i + m.s.length, m.i + m.s.length + 14).replace(/\s/g, ''))) return 'dbal';
      if (!house && !out0 && /(^|[^가-힣])원금(은|는|이|을)?(총|약)?$/.test(before.replace(/.*\d/, '')) && /(대출|금리|이자|상환|원리금|균등)/.test(raw)) return 'nloan'; }
    /* '부모님이 주실 수도 있는 1억은 빼고 봐줘'·'대출 5천은 제외하고' — 계산에서 빼 달라는 금액(excl)은 집값·현금 어느 칸에도 넣지 않아요
       (engine #174 PR #281 ChatGPT 독립 시험: 제외 요청한 1억을 집값으로 읽어 '1억 원 집이면'을 보여 주던 것) */
    if (/^(원)?(은|는|도|정도는?|까지는?)?(빼고(봐|계산|생각|보|해|알려|따져)|빼줘|빼주|제외|계산에서빼|넣지말|치지말|포함하지말|포함안)/.test(raw.slice(m.i + m.s.length, m.i + m.s.length + 16).replace(/\s/g, ''))) return 'excl';   // '보증금 2억 빼서 매수'(꺼내 쓰는 돈)는 제외가 아니에요
    if (/(주실수도있는|주실지모르는|받을수도있는|받을지모르는|줄수도있는|나올수도있는|들어올수도있는|미정인|확정안된|확실하지않은)$/.test(before)) return 'excl';
    if (/(보증금|전세금|전세)\S{0,2}$/.test(before)) return 'dep';                  // 바로 앞 말이 먼저('보증금 4억 연봉 9천' 의 4억은 보증금)
    /* 바로 앞이 '현금·가진 돈·모은 돈'이면 현금('가진 돈 3억 연봉 7천'의 3억 · '연봉 7천에 현금 3억'의 3억 — 앞쪽 연봉에 끌려가지 않게, 2026-12-03 상담 칸 점검) */
    /* '…집 예산 연봉 5천만'의 5천만은 연봉 — 바로 앞이 연봉·소득이면 그보다 앞의 '예산·현금'에 끌려가지 않게(12/10 실제 AI 시험 '되물음 반복(소득)' — 계산기가 연봉을 현금으로 읽어 소득을 다시 물음) */
    if (/(연봉|연소득|소득|월급|수입)(은|는|이|가|도|이요)?$/.test(before)) return 'income';
    if (/(현금|가진돈|모은돈|모아둔돈|예산|자금|저축|예금)\S{0,2}$/.test(before)) return 'cash';
    /* 바로 앞이 '집값·매매가·주택가격'이면 집값 — 뒤에 오는 '연봉'에 끌려가지 않게('집값 9억 연봉 6천'의 9억, engine #143 u4-09 · 혼합 비서 #142) */
    if (/(집값|주택가격|매매가격?|아파트가격|아파트값|집가격)\S{0,2}$/.test(before)) return 'price';
    /* '서울 집 8억 연봉 칠천'의 8억 — 바로 앞이 집·아파트면 1억 이상은 집값(뒤 '연봉'에 끌려가지 않게, 300문항 채점 12/5) */
    if (m.v >= 10000 && /(집|아파트|주택|빌라|오피스텔)$/.test(before) && !/(팔|판|살던|사는)집$/.test(before) && !/^(에팔|에매도|에내놓|에사|에샀|에산|주고|되면|될때|이면팔|면팔)/.test(after)) return 'price';
    /* '12억짜리' 는 집값(앞에 연소득이 있어도 — 2026-12-04 채점기 #141). 월세·공시·산 값·팔 값·보증금이 바로 앞이면 그 말이 먼저(Codex P2) */
    if (/^짜리/.test(after) && !/(월세|공시|취득가|샀|산값|매수가|분양가|분양받|팔면|매도가|팔값|팔때|보증금|전세)\S{0,4}$/.test(before)) return 'price';
    /* 금액 뒤에 빌린다는 말: '3억 대출받으면'·'3억 빌리면 월 상환액은'·'3억 원 대출 이자' — 빌리는 돈. '3억 대출 한도·얼마까지'처럼 한도를 묻는 말은 집값일 수 있어 그대로 */
    if (!/(보증금|전세금|전세|월세|집값|매매가|연봉|소득|현금|예산)\S{0,2}$/.test(before) && (/^(원)?(을|를|만|정도|쯤)?(대출|주담대|융자)?(을|를)?(받아|받으|받은|받을때|받고|받는|받았|빌리|빌려|빌릴|빌린|빌렸)/.test(after) || /^(원)?(대출|주담대|융자)(이자|상환|갚|원리금|금리|$|[.?!,])/.test(after))) return 'nloan';
    /* '부부합산 8천'·'소득 합쳐서 9천' 은 소득 — 합산·합쳐 낱말만으로는 소득으로 보지 않음('집 두 채 가격 합산 15억'은 집값, Codex P2) */
    if (/(부부|맞벌이|둘이|소득|연봉|월급|수입)\S{0,4}(합산|합쳐서?|합치면)\S{0,2}$/.test(before)) return 'income';
    if (/(연봉|연소득|소득|월급|버는|벌어|수입)\S{0,3}$/.test(before) || /^(원)?(정도|쯤|가량)?(인|이)?(연봉|소득|벌)/.test(after) && !/(보증금|전세|월세)/.test(before.slice(-4))) return 'income';
    { const li = Math.max(before.lastIndexOf('연봉'), before.lastIndexOf('소득'), before.lastIndexOf('월급'), before.lastIndexOf('수입')),
        lc = Math.max(before.lastIndexOf('현금'), before.lastIndexOf('가진'), before.lastIndexOf('모은'), before.lastIndexOf('예산'), before.lastIndexOf('자금'), before.lastIndexOf('저축'), before.lastIndexOf('예금'));
      if (li >= 0 && li > lc) return 'income'; }
    if (/월세\S{0,3}$/.test(before) && !/보증금\S{0,2}$/.test(before)) return m.v >= 10000 ? 'wdep' : 'wrent';   // '월세 1억에 150'의 1억은 월세 보증금(한 달 1억 원 월세는 없음 — 비서톡 연속 상담 채점 J07, engine #239)
    if (/(공시)/.test(before)) return 'pub';
    if (/^(되면|될때|에팔|팔면|에매도|면팔|이면팔)/.test(after)) return 'salep';   // '…샀는데 40억 되면' — 앞의 '샀'보다 뒤의 '되면'이 먼저(대표 실사용 12/4)
    if (/^에(20\d\d년(\d{1,2}월)?(\d{1,2}일)?에?)?(샀|산|매수|구입|사서|취득|사가|삼(?=[,.)!?]|$)|샀음)/.test(raw.slice(m.i + m.s.length, m.i + m.s.length + 20).replace(/\s/g, ''))) return 'acqp';
    if (/(취득가|샀|산값|매수가|분양가|분양받)/.test(before) || /^(에샀|에산|주고샀|주고산|에매수|에분양|에사서|에구입|에사가|에삼(?=[,.)!?]|$))/.test(after)) return 'acqp';
    if (/^(되면|될때|에팔|팔면|에매도|면팔|이면팔|까지오르|으로오르|로오르)/.test(after) || /(팔면|매도가|팔값|팔때)\S{0,2}$/.test(before)) return 'salep';
    if (/(보증금|전세금|전세|보증)/.test(before)) return 'dep';
    if (/^정도로/.test(after) && /(아파트|집|빌라|주택|오피스텔|단지|매물)\S{0,4}$/.test(before)) return 'price';   // '아파트 8억 정도로 알아보는데' 는 집값(Codex P2)
    if (/(현금|모은|가진|예산|자금|모아|저축|예금)/.test(before) || /^(있|모았|가지|정도있|정도로|모아|으로|로집|로아파트|가지고)/.test(after)) return 'cash';
    return 'price';
  }
  /* 널리 쓰는 동네·생활권 이름 → 시·군·구(개체 사전 1차, engine #141). 한 시·군·구에 거의 다 들어가는 이름만(여러 구에 걸친 '강남권'·'마용성' 같은 묶음은 길잡이 좁히기가 따로 맡아요) */
  const REGION_ALIAS = [['목동', '양천구'], ['잠실', '송파구'], ['문정', '송파구'], ['대치', '강남구'], ['압구정', '강남구'], ['개포', '강남구'], ['도곡', '강남구'], ['반포', '서초구'], ['잠원', '서초구'], ['방배', '서초구'],
    ['여의도', '영등포구'], ['상계동', '노원구'], ['중계동', '노원구'], ['하계동', '노원구'], ['고덕', '강동구'], ['둔촌', '강동구'], ['명일동', '강동구'], ['왕십리', '성동구'], ['성수동', '성동구'], ['옥수동', '성동구'], ['금호동', '성동구'],
    ['아현', '마포구'], ['공덕', '마포구'], ['상암', '마포구'], ['이촌', '용산구'], ['한남', '용산구'], ['흑석', '동작구'], ['사당', '동작구'], ['길음', '성북구'], ['미아', '강북구'], ['신림', '관악구'], ['봉천', '관악구'],
    ['마곡', '강서구'], ['등촌', '강서구'], ['신도림', '구로구'], ['창동', '도봉구'], ['은평뉴타운', '은평구'], ['불광', '은평구'], ['수색동', '은평구'], ['답십리', '동대문구'], ['청량리', '동대문구'], ['이문동', '동대문구'], ['휘경', '동대문구'],
    ['판교', '성남시 분당구'], ['송도', '연수구'], ['센텀', '해운대구'], ['마린시티', '해운대구']];
  /* 생활권·신도시 이름 → 법정동(대표 12/26 '광주 상무지구 상가 시세'가 0건으로 끝나던 것 — 실거래 신고는 법정동 기준이라 생활권 이름으로는 못 찾음).
     공식·공공 자료로 위치를 확인한 것만 넣어요(출처는 각 줄 src). 동 이름은 assets/bjd.json(행정안전부 법정동) 에 있는 것만 — 시험 tools/place-alias-test.js 가 확인.
     o: [{ code 시·군·구, dongs 법정동(빈 배열 = 시·군·구 전체) }] · 여러 곳(o 둘 이상 또는 dongs 둘 이상)이면 고르게 물어요. no: 이 말 뒤에 오면 생활권 이름이 아님(판교동 = 법정동) */
  const PLACE_ALIAS = [
    { w: ['상무지구', '상무신도심', '상무신도시'], o: [{ code: '12240', dongs: ['치평동'] }], wide: '넓게는 유촌동 일대까지 말해요',
      src: '한국학중앙연구원 광주문화예술인문스토리플랫폼 「상무지구」 — 넓게는 치평동·상무1동·유촌동 일대, 좁게는 치평동(확인 2026-12-26)' },
    { w: ['판교신도시', '판교테크노밸리', '판교'], no: /^(동|로|역)/, o: [{ code: '41135', dongs: ['삼평동', '백현동', '판교동', '하산운동', '운중동'] }],
      src: '한국민족문화대백과사전(한국학중앙연구원) 「판교신도시」 — 분당구 삼평동·백현동·판교동·하산운동·운중동 5개 법정동(확인 2026-12-26)' },
    { w: ['위례신도시', '위례'], o: [{ code: '11710', dongs: ['거여동', '장지동'] }, { code: '41131', dongs: ['창곡동', '복정동'] }, { code: '41450', dongs: ['학암동', '감이동'] }],
      src: '국토교통부고시 제2025-947호 위례지구 택지개발사업 — 송파구 거여동·장지동, 성남시 수정구 창곡동·복정동, 하남시 학암동·감이동 일원(확인 2026-12-26)' },
    { w: ['광교신도시', '광교'], no: /^(산|저수지)/, o: [{ code: '41117', dongs: ['이의동', '원천동', '하동'] }, { code: '41465', dongs: ['상현동'] }],
      src: '경기도 광교택지개발사업 준공 발표(2025.2.6, 서울신문 보도) — 수원시 영통구 이의동·원천동·하동, 용인시 수지구 상현동 일원(확인 2026-12-26)' },
    { w: ['청라국제도시', '청라지구', '청라'], o: [{ code: '28275', dongs: ['청라동'] }],
      src: '행정안전부 법정동(assets/bjd.json) 서해구 청라동 · 인천광역시 산업단지 안내 "서해구 파랑로 460(청라동)"(확인 2026-12-26)' },
    /* 옛 구 이름(인천 행정체제 개편 2026.7.1 — 인천광역시 누리집 '행정체제 개편' 안내: 중구 내륙·동구 → 제물포구, 중구 섬지역 → 영종구, 서구 → 서해구(아라뱃길 남쪽)·검단구(북쪽)) */
    { w: ['인천광역시 동구', '인천 동구', '인천동구'], old: 1, o: [{ code: '28125', dongs: [] }], src: '인천광역시 행정체제 개편(2026.7.1 시행) — 동구는 중구 내륙과 합쳐 제물포구(확인 2026-12-27)' },
    { w: ['인천광역시 중구', '인천 중구', '인천중구'], old: 1, o: [{ code: '28125', dongs: [] }, { code: '28155', dongs: [] }], src: '인천광역시 행정체제 개편(2026.7.1 시행) — 중구 내륙은 제물포구, 섬지역(영종·용유)은 영종구(확인 2026-12-27)' },
    { w: ['인천광역시 서구', '인천 서구', '인천서구'], old: 1, o: [{ code: '28275', dongs: [] }, { code: '28290', dongs: [] }], src: '인천광역시 행정체제 개편(2026.7.1 시행) — 서구는 아라뱃길 남쪽 서해구, 북쪽 검단구(확인 2026-12-27)' },
    /* 12/26 운영 v2 10턴 대화 '원주 기업도시 쪽은 어때' → 원주시 전체 후보로 답하던 것 */
    { w: ['원주기업도시', '원주 기업도시'], o: [{ code: '51130', dongs: ['지정면', '호저면'] }], wide: '대부분 지정면(가곡리·신평리 일대)이에요',
      src: '강원특별자치도 누리집 「원주기업도시」 — 위치 원주시 지정면·호저면 일원 529만㎡(확인 2026-12-26)' },
    { w: ['원주혁신도시', '원주 혁신도시'], o: [{ code: '51130', dongs: ['반곡동'] }],
      src: '강원특별자치도 누리집 「강원원주 혁신도시」 — 위치 원주시 반곡동 일원 360만㎡(확인 2026-12-26)' },
    { w: ['동탄신도시', '동탄1신도시', '동탄2신도시'], o: [{ code: '41597', dongs: [] }],
      src: '화성시 동탄구(2026년 구 설치) — 국토교통부 2026.6.30 보도자료 "동탄구" 표기(확인 2026-12-26)' },
    /* 지도 검색용 생활권 이름(map: 1 — 지도 찾기 칸만 씀, 글 읽기 placeOf 는 건너뜀: '서면'(문서)·'홍대'처럼 문장 속 다른 뜻이 있어 AI 쪽은 메인이 시험 뒤 켬).
       12/27 시험 담당: 지도에서 '서면'을 찾으면 강원 홍천 서면만 나와 부산 서면(부전동·전포동)을 못 찾던 것 */
    { w: ['서면', '서면역'], map: 1, o: [{ code: '26230', dongs: ['부전동', '전포동'] }],
      src: '한국민족문화대백과사전(한국학중앙연구원) 「부산진구」 — 부전동 "전포동과 함께 부산 최대의 상권인 서면을 형성", 전포동 "서쪽은 부전동과 함께 서면으로 불리는 곳"(확인 2026-12-27)' },
    { w: ['강남역'], map: 1, o: [{ code: '11680', dongs: ['역삼동'] }, { code: '11650', dongs: ['서초동'] }],
      src: '서울시 내 손안에 서울 「2호선 역명 따라 만나는 옛이야기」 — "강남역은 강남구 역삼동과 서초구 서초동에 걸쳐 위치"(확인 2026-12-27)' },
    { w: ['홍대입구', '홍대앞', '홍대'], map: 1, o: [{ code: '11440', dongs: ['서교동', '상수동'] }],
      src: '한국민족문화대백과사전 「홍익대학교」 — "서울특별시 마포구 상수동", 서울시 내 손안에 서울 「\'홍대앞\' 어제와 오늘」 — 홍대앞 서교동 365번지(확인 2026-12-27)' },
    { w: ['성수역', '성수'], map: 1, no: /^(동|로|대교)/, o: [{ code: '11200', dongs: ['성수동1가', '성수동2가'] }],
      src: '서울시 내 손안에 서울 「2호선 역명 따라 만나는 옛이야기」 — 성수역 "인근에 성수동이 있어서 역명으로 정하였다" · 행정안전부 법정동(assets/bjd.json) 성동구 성수동1가·성수동2가(확인 2026-12-27)' },
    { w: ['건대입구', '건대입구역', '건대'], map: 1, o: [{ code: '11215', dongs: ['화양동'] }],
      src: '서울시 내 손안에 서울 「2호선 역명 따라 만나는 옛이야기」 — 건대입구역 "광진구 화양동에 소재"(확인 2026-12-27)' }];
  const PLACE_CTX = /^\s*(?:역)?\s*(?:에\s*있는\s*|에서\s*(?:가까운|걸어서)\s*|쪽\s*)?(?:근처|주변|인근|부근|일대|쪽|상권|동네|역세권|아파트|오피스텔|빌라|상가|원룸|투룸|전세|월세|매매|시세|집값|땅|토지|건물)/;
  /** 글 안의 생활권 이름 → { w, opts:[{code, dongs}], wide, src } 또는 null */
  function placeOf(text, env) {
    /* 읽는 순서는 place-read.js 한 곳: 공식 행정구역이 먼저, 별칭은 남은 낱말이 통째로 같을 때만(1/2 '보령시 청라면'이 인천 청라로, '강릉시 사천면 판교리'가 분당 판교로 읽히던 것) */
    const PR = root.JDJ_PLACE || (typeof window === 'undefined' && typeof require === 'function' ? require('./place-read.js') : null), hit = PR ? PR.alias(text, PLACE_ALIAS, env, PLACE_CTX) : null;
    if (hit) return { w: hit.w, opts: hit.P.o, wide: hit.P.wide || '', src: hit.P.src, old: !!hit.P.old };
    return null;
  }
  /** 지도 찾기 칸: 검색어 전체가 생활권 이름이면(띄어쓰기 무시, '부산 서면'처럼 앞에 시·도·시·군·구 이름이 붙어도) → { w, opts, src } | null.
      글 읽기(placeOf)와 같은 사전을 쓰되 map 전용 이름도 봄 — 결과는 '사람이 많이 찾는 생활권'을 먼저 보이고 같은 이름의 법정동·읍·면은 다른 후보로 */
  const MAP_SD = { '11': ['서울', '서울시', '서울특별시'], '26': ['부산', '부산시', '부산광역시'], '27': ['대구', '대구시', '대구광역시'], '28': ['인천', '인천시', '인천광역시'], '29': ['광주', '광주시', '광주광역시'],
    '30': ['대전', '대전시', '대전광역시'], '31': ['울산', '울산시', '울산광역시'], '41': ['경기', '경기도'] };
  function placeMap(q) {
    const t = String(q || '').replace(/\s+/g, '');
    if (t.length < 2) return null;
    for (const P of PLACE_ALIAS) for (const w of P.w) {
      const ww = w.replace(/\s+/g, '');
      const pre = t.length > ww.length && t.endsWith(ww) ? t.slice(0, -ww.length) : '';
      /* 앞에 붙은 말은 그 생활권의 시·도 이름만('부산 서면' ○, '춘천시 서면'·'홍천 서면' ✕ — 다른 곳의 같은 이름 면은 보통 찾기로) */
      if (t === ww || (pre && P.o.some(o => (MAP_SD[String(o.code).slice(0, 2)] || []).indexOf(pre) >= 0)))
        return { w, opts: P.o, src: P.src, old: !!P.old };
    }
    return null;
  }
  /* 재개발 단계 낱말 → 단계 번호(redev-core STAGES) */
  const STAGE_W = [['관리처분', '8'], ['사업시행', '7'], ['조합설립', '5'], ['추진위', '4'], ['구역지정', '3'], ['정비구역', '3'], ['이주', '9'], ['착공', '10']];
  /** c(띄어쓰기 없는 이름)가 문장 raw 에 낱말 머리로 있는지 — 앞이 한글이 아니거나, 바로 앞이 시·도 이름(서울·경기 …)이면 머리로 봐요 */
  /** 전세·월세 말이 나온 질문의 의도 — 'lease'(임차: 전세로 들어가기·전세대출 한도·월세 방 구하기) · 'buy'(매수: 전세 살다가 집 사기·보증금 빼서 사기·전세 끼고 사기)
      · 'other'(전월세 비교·보증금 안전·인상·재계약·기존 대출 정정) · ''(전세·월세 말 없음). f 는 빈칸 뺀 글. #89: 임차 질문을 매매 대출 한도로 읽어 집값을 되묻던 것 */
  function rentIntent(f) {
    f = String(f || '').replace(/\s/g, '');
    if (!/(전세|월세|반전세|보증금)/.test(f)) return '';
    if (/(매매|매수|사려|사고싶|살집|집을사|집사|집살|아파트살|아파트사|살수있는집|집값|분양|청약|갭|전세끼|세끼고|팔(?:고|아|았|때|면|까|려|지|수|게|기|건|거|집|생각|예정|자)|주담대|담보|갈아타|살다가|살다|빼서|빼고|돌려받아서?사|내집마련|매입)/.test(f)) return 'buy';
    if (/(뭐가|어느|나아|나은|비교|vs|이랑|랑전세|랑월세|전환|안전|떼일|돌려받|보증보험|사기|확인할|재계약|만기|갱신|올려|올린|인상|잔액|잔금|남은|받은|받았|갚|정정|이야$|이에요$)/.test(f)) return 'other';
    if (/(들어가|들어갈|입주|구하|구해|얻으|얻을|계약하|이사가|이사갈|살수있|전세(자금)?대출(한도|얼마|받으면|받을|가능)|대출(포함|받아|끼고|얼마|가능|있으면)|가능할까|가능해|되나요|될까|돼\?)/.test(f)) return 'lease';
    return 'other';
  }
  const RENT_IN = f => rentIntent(f) === 'lease';
  /** 시·군·구 이름에서 '군·시·구'를 떼면 흔한 낱말과 같아지는 것(engine #168 실제 AI 시험 12/10) */
  const BARE_WORD = /^(동안|예산|무주|고령|음성|장수|영동|고성|보성|광양|진도|완도|정선|영양|청양|화순|단양|양구|인제|함평|부여|서천|성주|의성|태안|연수)$/;   // 연수: '연 수익률·연수익·연 수입'(8회차 qb05-4 — 광주 대화가 인천 연수구로)
  /* 통합된 시·도의 옛 이름(2026 전남광주통합특별시 — 공개 색인 index.json 의 short 는 '전남광주'뿐): '광주 서구'·'광주광역시 북구'·'전남 순천'을 그 시·도로 읽음
     (12/26 운영 24턴 시험 '광주 상무지구 상가 시세' — '광주'를 시·도로 못 읽어 서구가 여러 곳 중 하나로 남고, '광주'가 경기 광주시로 잡히던 것). 자료: assets/bjd.json sd['12'] */
  const SIDO_ALT = { '전남광주통합특별시': ['광주광역시', '전라남도', '광주', '전남'] };
  const sdIn = (flat, sido, short) => !!((short && flat.indexOf(short) >= 0) || (sido && flat.indexOf(String(sido).replace(/\s/g, '')) >= 0) || (SIDO_ALT[sido] || []).some(a => flat.indexOf(a) >= 0));
  function wordAt(raw, c, sidos) {
    const re = new RegExp(c.split('').map(ch => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), 'g'); let m;
    while ((m = re.exec(raw))) {
      const pre = raw.slice(0, m.index).replace(/\s+$/, '');
      if (!/[가-힣]$/.test(pre) || pre.length < m.index) return true;   // 앞이 한글이 아니거나 띄어 썼으면 머리
      if ((sidos || []).some(s => pre.endsWith(s.short) || pre.endsWith(String(s.name).replace(/\s/g, ''))) || /(서울|경기|인천|부산|대구|광주|대전|울산|세종|강원|충북|충남|전북|전남|경북|경남|제주)(시|도)?$/.test(pre)) return true;
    }
    return false;
  }
  function cityDistrictChoice(raw, sgg, sidos) {
    const groups = new Map();
    for (const g of sgg) {
      const match = /^(.+시)\s+(\S+구)$/.exec(g.name || '');
      if (!match || !g.code) continue;
      const name = match[1], key = JSON.stringify([g.sido, name]);
      if (!groups.has(key)) groups.set(key, { name, districts: [] });
      const { districts } = groups.get(key);
      if (!districts.some(d => d.code === g.code)) districts.push(g);
    }
    const matches = [...groups.values()].filter(({ name, districts }) => {
      if (districts.length < 2) return false;
      const alias = name.slice(0, -1);
      return [name, alias].some(word => {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const token = new RegExp(escaped + '(?:에서는|에서|으로|은|는|이|가|도|로|요)?(?![가-힣A-Za-z0-9])');
        const match = token.exec(raw);
        return match && wordAt(raw.slice(0, match.index + word.length), word, sidos);
      });
    });
    return matches.length === 1 ? matches[0] : undefined;
  }
  /** 문장 → {money:{role:만원}, moneys:[{v, role}], date, endMonth, houses, kids, newly, own, rel, deal, area, myscore, stage, region:{code,name}, sido}
      ctx.sgg: [{code, name, sido, short}] · ctx.today 'YYYY-MM-DD'(달만 쓴 날짜를 다가오는 달로) */
  function zoneIn(flat, ZS) {
    const F = flat.replace(/[-‐–·]/g, ''); let best = [], bl = 0;
    for (const z of ZS) {
      const k = String(z && z.n || '').replace(/[\s\-‐–·]/g, ''); if (k.length < 2 || k.length < bl) continue;
      const i = F.indexOf(k); if (i < 0) continue;
      if (k.length < 5 && !new RegExp('^(?:\\d+)?(?:구역|재개발|재건축|지구|촉진|정비)').test(F.slice(i + k.length)) ) continue;
      if (/\d$/.test(k) && /^\d/.test(F.slice(i + k.length))) continue;   // 신당8 ↛ 신당81
      if (k.length > bl) { best = [z]; bl = k.length; } else best.push(z);
    }
    if (best.length > 1) { const g = best.filter(z => z.gn && F.indexOf(z.gn) >= 0); if (g.length) best = g; }
    return best.length === 1 ? best[0] : null;
  }
  /** 광주 두 곳 가르기 → null(해당 없음) | { pick: 시·군·구 } | { choice: cityChoice } */
  const GG_GJ_W = /(경기\s*도?\s*광주|곤지암|오포|초월|퇴촌|경안동|태전동|쌍령동|탄벌동|도척면|남종면|남한산성|능평|양벌|목현동|신현리|직동|매산리)/;
  const GJ_METRO_W = /(광주\s*광역\s*시|광역\s*시\s*광주|광주\s*(?:시\s*)?(?:동구|서구|남구|북구|광산구)|광산구|상무지구|첨단지구|수완지구|봉선동|치평동)/;
  function gwangjuOf(raw, flat, best, sgg) {
    const gg = sgg.find(g => g.name === '광주시' && /경기/.test(String(g.sido || '')));
    if (flat.indexOf('광주') < 0) return gg && !best && /(곤지암|오포읍|초월읍|퇴촌면|남한산성면|도척면|남종면)/.test(raw) ? { pick: { code: gg.code, name: gg.name, sido: gg.sido, short: gg.short } } : null;   // '곤지암 오피스텔' — 경기 광주시 읍·면 이름만
    const metro = sgg.filter(g => /광주/.test(String(g.sido || '')) && /^(동구|서구|남구|북구|광산구)$/.test(String(g.name || ''))).sort((a, b) => String(a.code).localeCompare(String(b.code)));
    if (!gg || !metro.length) return null;
    const lab = g => g === gg ? '경기 광주시' : '광주광역시 ' + g.name, dd = g => ({ code: g.code, name: g.name, sido: g.sido, short: g.short });
    const isGG = best && best.code === gg.code, isMetro = best && metro.some(g => g.code === best.code);
    if (GG_GJ_W.test(raw)) return isGG || !best ? { pick: { code: gg.code, name: gg.name, sido: gg.sido, short: gg.short } } : null;
    if (isMetro) return null;                                       // '광주 서구'·'광주광역시 북구' — 이미 정해짐
    if (best && !isGG) return null;                                 // 다른 지역을 말함(예: '광주 말고 성남') — 그대로
    if (GJ_METRO_W.test(raw)) return { choice: { name: '광주광역시', districts: metro.map(dd), lab: metro.map(lab) } };
    /* '광주'·'광주시'만: 두 곳 */
    if (!/광주\s*(?:시)?(?![가-힣])|광주(?:시)?(?:에서|에|의|쪽|은|는|이|가|도|로|으로|오피스텔|아파트|빌라|상가|다가구|단독|토지|땅|집값|시세|전세|월세|매매)/.test(raw)) return null;
    const all = [gg].concat(metro);
    return { choice: { name: '광주', amb: 1, gj: 1, districts: all.map(dd), lab: all.map(lab), ask: '광주광역시와 경기 광주시 중 어디인가요?' } };
  }
  /** 'A 말고'의 A 가 지역이 아니라 종류·계약 말로 끝나면('강남구 아파트 말고 빌라' · '제주도 전세 신규 계약 말고 갱신') 그 지역까지 버리지 않음 — 뒤에 새 지역이 없을 때만 앞 지역을 씀 */
  function extract(text, ctx) { const e = extract0(text, ctx); if (e.region || e.sido || e.cityChoice) return e; const m = /(?:^|[,.!?]\s*)([^,.!?\d]*?)\s*(?:계약|신규|갱신|직거래|중개\s*거래|전세|월세|매매|아파트|빌라|연립|다세대|오피스텔|단독주택|다가구|상가|사무실|건물|빌딩|토지|땅|공장|창고|것|거|곳|순|조건|가격|비싼|싼)\s*(?:은|는)?\s*(?:말고(?!도)|아니고|아니라)(?=\s)/.exec(String(text || '')); if (!m || !m[1].trim()) return e;
    const p = extract0(m[1], ctx); ['region', 'sido', 'cityChoice', 'dong'].forEach(k => { if (p[k] != null && e[k] == null) e[k] = p[k]; }); return e; }
  function extract0(text, ctx) {
    /* 'A 말고 B'·'A 아니고 B'·'A 아니라 B'(6회차 qb05 '경기도 광주 말고 전남 쪽 광주광역시야' — 부정한 A 를 지역·조건으로 읽음): 부정한 앞부분은 빼고 읽음('말고도'는 그대로) */
    text = String(text || '').replace(/(^|[,.!?]\s*)([^,.!?\d]*?)\s*(?:말고(?!도)|아니고|아니라)\s+/g, (m, p, seg) => /(집값|돈|비용|금액|가격|세금)\s*$/.test(seg) ? m : p);   // 숫자가 든 앞부분('10억 집값 말고 드는 돈')은 그대로
    const raw = spokenFix(String(text || '').replace(/\s+/g, ' ').trim()).text, flat = raw.replace(/\s/g, '').replace(/(\d|㎡|평|억|천|만)대(?=[전구])/g, '$1대·'), out = { money: {}, moneys: [] };   // '84㎡대 전세'·'30평대 구축'을 붙여 읽으면 '대전'·'대구'(6회차 qb04 — 계산동 질문이 대전광역시로)   // 말로 한 금액 오인식('이옥')도 바로잡아 읽음
    const ms0 = moneys(raw);
    for (const m of ms0) { let r = moneyRole(raw, m); if (r === 'dep' && out.money.dep != null && out.money.wdep == null) r = 'wdep'; out.moneys.push({ v: m.v, role: r }); if (out.money[r] == null) out.money[r] = m.v; else if (r === 'price' && out.money.salep == null && out.money.acqp != null) out.money.salep = m.v; }
    if (out.money.debtMon != null && out.money.debt == null) out.money.debt = out.money.debtMon * 12;   // 기존 대출 매달 납입액 × 12 = 1년 원리금(DSR 입력, calc #385 H1)
    const wr = /월세\s*(\d{2,4})(?!\s*(억|천|만|%|평|㎡|\d))/.exec(raw); if (wr && out.money.wrent == null) out.money.wrent = +wr[1];   // '월세 100' = 100만 원
    /* '월세 1억에 150'·'월세 5천/100' = 보증금 1억(5천)에 월 150(100)만 원(engine #239 J07 — 1억을 한 달 월세로 읽어 전환율 1200%가 나오던 것) */
    { const wm = /월세\s*(?:보증금\s*)?(\d+(?:\.\d+)?\s*억(?:\s*\d+\s*천?\s*만?)?|\d[\d,]*\s*천\s*만?)\s*(?:원\s*)?(?:에|\/|,|이고|짜리)\s*(?:월\s*)?(\d{2,4})\s*(?:만\s*원?)?(?!\s*(억|천|%|평|㎡|\d))/.exec(raw);
      if (wm) { const dv = (moneys(wm[1])[0] || {}).v; if (dv > 0) { out.money.wdep = dv; out.money.wrent = +wm[2]; out.moneys.forEach(x => { if (x.v === dv && (x.role === 'wrent' || x.role === 'price' || x.role === 'dep')) x.role = 'wdep'; }); if (out.money.dep === dv && !/(전세|보증금)\s*\S{0,3}$/.test(raw.slice(0, raw.indexOf(wm[0])))) delete out.money.dep; } } }
    /* '월세가 90만 원에서 120만 원으로 오를 것 같아' — 앞은 지금 월세(wrent), 뒤는 오를 것으로 보는 월세(wrentNew, 확정 아님).
       뒤 금액을 현금으로 읽어 '현금 120만 원 기준'이라 하던 것(engine #174 PR #281 ChatGPT 독립 시험) */
    { const rc = /(월세|차임|임대료|렌트비)[^0-9]{0,8}(\d[\d,.]*\s*(?:억|천|만)?\s*(?:\d+\s*천?\s*만?)?\s*원?)\s*에서\s*(\d[\d,.]*\s*(?:억|천|만)?\s*(?:\d+\s*천?\s*만?)?\s*원?)\s*(?:으로|로)?\s*(오를|오른|올라|올릴|올린|올려|인상|바뀔|바꾼|바꾸|변경|내릴|내린|내려|낮춘|낮출|조정)/.exec(raw);
      if (rc) { const a = (moneys(rc[2])[0] || {}).v, b = (moneys(rc[3])[0] || {}).v;
        if (a > 0 && b > 0 && a < 10000 && b < 10000) { out.money.wrent = a; out.money.wrentNew = b; out.moneys.forEach(x => { if (x.v === a && x.role !== 'wdep') x.role = 'wrent'; else if (x.v === b && x.role !== 'wdep') x.role = 'wrentNew'; }); if (out.money.cash === b) delete out.money.cash; if (out.money.price === b) delete out.money.price; } } }
    /* '15억 집이 29억 되면' 처럼 집값이 둘이면 앞은 산 값, 뒤는 팔 값 */
    /* '현금 3억 중 5천만 원은 남겨둘 거야' — 남겨 둘 돈(keep)은 쓸 돈에서 빼요(engine #174 B8, PR #243: 3억 전부로 계산하던 것).
       남김 낱말 바로 앞 금액이 남겨 둘 돈, 같은 문장의 다른 현금은 전체 현금 */
    if (/(남겨|남길|남겨둘|비상금|예비비|예비로|안쓸|쓰지않|빼놓|빼둘|떼어|떼놓)/.test(flat)) {
      let k = -1; out.moneys.forEach((x, i) => { const m = ms0[i]; if (!m) return; const af = raw.slice(m.i + m.s.length, m.i + m.s.length + 14).replace(/\s/g, '');
        if (/^(원)?(은|는|만|정도는?|쯤은?)?(남겨|남길|비상금|예비|안쓸|쓰지않|빼놓|빼둘|떼어|떼놓)/.test(af)) k = i;
        /* 금액이 뒤에 오는 말: '남겨 둘 돈은 3억이야'·'비상금은 5천' (engine #174 PR #245 — 앞말을 못 읽어 3억을 현금으로 받던 것) */
        else if (k < 0 && /(남겨둘돈|남길돈|남겨놓을돈|남겨둘금액|비상금|예비비|예비자금|안쓸돈|빼둘돈|떼어둘돈)(은|는|이|가|도|으로|로)?(전부|모두|다)?$/.test(raw.slice(Math.max(0, m.i - 14), m.i).replace(/\s/g, ''))) k = i; });
      if (k >= 0 && (out.moneys[k].role === 'cash' || out.moneys[k].role === 'price')) {
        const kv = out.moneys[k].v; out.moneys[k].role = 'keep'; out.money.keep = kv;
        const rest = out.moneys.filter((x, i) => i !== k && x.role === 'cash');
        if (rest.length) out.money.cash = rest[0].v; else if (out.money.cash === kv) delete out.money.cash;
        if (out.money.price === kv) delete out.money.price;
      }
    }
    const pr = out.moneys.filter(x => x.role === 'price');
    if (pr.length >= 2 && out.money.acqp == null && out.money.salep == null && /(팔|매도|되면|오르)/.test(flat)) { out.money.acqp = pr[0].v; out.money.salep = pr[1].v; delete out.money.price; }
    let d = /((?:19[3-9]|20\d)\d)\s*[.년\-/]\s*(\d{1,2})\s*[.월\-/]\s*(\d{1,2})\s*일?/.exec(raw);   // 생년월일(1930~1999년)도 — 청약 상담 '1990년 5월 1일'을 못 알아듣던 것(2026-12-09)
    if (d) out.date = `${d[1]}-${String(d[2]).padStart(2, '0')}-${String(d[3]).padStart(2, '0')}`;
    else {
      const ym = /(20\d\d)\s*[.년\-/]\s*(\d{1,2})\s*월?(?!\s*\d)/.exec(raw), mo = /(내년|올해|다음\s*달)?\s*(\d{1,2})\s*월/.exec(raw);
      const today = (ctx && ctx.today) || todayKst();
      if (ym && +ym[2] >= 1 && +ym[2] <= 12) out.endMonth = `${ym[1]}-${String(ym[2]).padStart(2, '0')}`;
      else if (mo && +mo[2] >= 1 && +mo[2] <= 12) {
        let y = +today.slice(0, 4); const cm = +today.slice(5, 7), mm = +mo[2];
        if (mo[1] === '내년') y++; else if (!mo[1] && mm < cm) y++;
        out.endMonth = `${y}-${String(mm).padStart(2, '0')}`;
      }
    }
    const h = /(\d)\s*(채|주택)/.exec(raw) || (/(두|세|네)\s*채/.exec(raw) ? { 1: { 두: 2, 세: 3, 네: 4 }[/(두|세|네)\s*채/.exec(raw)[1]] } : null);
    if (h) out.houses = Math.min(4, +h[1]);
    if (/무주택/.test(flat)) out.own = 'none'; else if (/(생애최초|첫집|생초|처음집)/.test(flat)) out.own = 'first'; else if (/(1주택|한채|집한채)/.test(flat)) out.own = 'one'; else if (out.houses >= 2) out.own = 'multi';
    const k = /(아이|자녀|애)\s*(\d)/.exec(raw); if (k) out.kids = +k[2];
    if (/신혼/.test(flat)) out.newly = 'y'; else { const mr = /결혼(한지)?(\d)년/.exec(flat); if (mr && +mr[2] <= 7) out.newly = 'y'; }   // 신혼 = 혼인 7년 안(정책대출 기준)
    if (/(신생아|출산|아이낳|애낳)/.test(flat)) out.baby = 'y';
    if (/맞벌이/.test(flat)) out.dual = 'y';
    if (/(배우자|아내|남편|와이프|부인)/.test(flat)) out.rel = 'spouse'; else if (/(미성년|어린)/.test(flat)) out.rel = 'minor'; else if (/(아들|딸|자녀|자식|손주|손자|손녀)/.test(flat)) out.rel = 'child'; else if (/(부모님께|부모에게|어머니께|아버지께)/.test(flat)) out.rel = 'parent';
    if (/월세/.test(flat) && !/전세/.test(flat)) out.deal = 'wolse'; else if (/전세/.test(flat)) out.deal = 'jeonse'; else if (/(매매|매수|매도|사고|살때|팔때|집값)/.test(flat)) out.deal = 'sale';
    let ar = /(\d{2,3})\s*평/.exec(raw); if (ar && +ar[1] >= 8 && +ar[1] <= 120) out.area = Math.round(+ar[1] * 2.48);
    ar = /(\d{2,3})\s*(㎡|m2|제곱|타입)/i.exec(raw); if (ar && +ar[1] >= 20 && +ar[1] <= 300) out.area = +ar[1];
    const sc = /(가점|점수)\D{0,4}(\d{1,2})\s*점/.exec(raw) || (/청약/.test(flat) ? /(\d{1,2})\s*점/.exec(raw) : null);
    if (sc) { const v = +sc[sc.length - 1]; if (v >= 0 && v <= 84) out.myscore = v; }
    /* '정비구역 지정이 철회됐대'·'해제 고시는 없고 지정은 유지'·'계약만 취소, 구역 지정은 그대로'는 지금 단계를 말한 게 아니라 지정 상태 얘기 — '정비구역 지정 단계'로 읽지 않음(engine #251) */
    for (const [w, n] of STAGE_W) if (flat.indexOf(w) >= 0) { if (n === '3' && /(해제|취소|철회|효력|무효|무산|백지화|빠졌|풀렸|유지|그대로|살아있)/.test(flat)) continue; out.stage = n; break; }
    /* 집예보가 아는 정비구역 이름('창신동23-606번지일원 재개발 언제 돼요?') → 그 구역의 지금 단계를 채워요(아는 값은 되묻지 않기, engine #176).
       ctx.zones = 서울시 정비사업 추진현황(data/redev/zones.json z) — 짧은 이름(본동·영천)은 뒤에 '구역·재개발·재건축'이 붙을 때만, 같은 이름 여러 곳이면 구 이름으로 좁히고 그래도 여럿이면 채우지 않아요 */
    if (ctx && ctx.zones && ctx.zones.length && /(재개발|재건축|정비|구역|조합|번지|일원|지구|단계|언제|입주권)/.test(flat)) {
      const z = zoneIn(flat, ctx.zones);
      if (z) { out.zone = { id: z.id, n: z.n, gn: z.gn || '', st: z.st, sn: z.sn || '' }; if (out.stage == null && +z.st >= 3) out.stage = String(z.st); }
    }
    if (/장기일반/.test(flat)) out.rtype = 'l'; else if (/단기/.test(flat) && /임대/.test(flat)) out.rtype = 's';
    const sgg = (ctx && ctx.sgg) || [], PRD = root.JDJ_PLACE || (typeof window === 'undefined' && typeof require === 'function' ? require('./place-read.js') : null), OFC = PRD && PRD.one ? PRD.one(raw, ctx) : null, ofG = OFC && sgg.find(x => String(x.code) === OFC.code);
    let best = ofG ? { code: ofG.code, name: ofG.name, sido: ofG.sido, short: ofG.short } : null;   // 시·군·구 + 읍·면·동(리)을 이어 말했으면 그곳으로 정해짐(place-read one)
    if (!ofG) for (const g of sgg) {
      const nm = String(g.name || ''), cand = [nm.replace(/\s/g, '')];
      const last = nm.split(' ').pop(); if (last !== nm) cand.push(last);
      const bare = last.replace(/(구|시|군)$/, ''); if (bare.length >= 2) cand.push(bare);
      for (const c of cand) {
        if (c.length < 2 || flat.indexOf(c) < 0) continue;
        /* '군·시·구' 꼬리를 뗀 이름이 흔한 낱말과 같으면(예산·무주택·고령자·음성·장수·영동대로·고성능) 시·도를 함께 쓰거나 바로 뒤가 지역 말일 때만
           (12/10 20~30턴 실제 AI 시험: '무주택이고 현금 3억…'이 '전북 무주군 기준' 계산, '집 예산 5억'이 충남 예산군으로 — 담보 비율·규제 지역이 바뀌어 숫자가 틀림) */
        if (c === bare && c !== nm.replace(/\s/g, '') && BARE_WORD.test(c) && !(c === '연수' && /연수동/.test(raw)) && !(g.short && flat.indexOf(g.short) >= 0) && !(g.sido && flat.indexOf(String(g.sido).replace(/\s/g, '')) >= 0)
          && !new RegExp(c + '\\s*(?:군|읍|면|아파트|빌라|주택(?!\\s*(?:수|자))|단독|상가|토지|땅|집값|시세|쪽|지역|근처|에서|으로\\s*이사|로\\s*이사)').test(raw)) continue;
        /* 낱말 머리에서만(engine #168 — '삼성동'의 '성동'을 성동구로 읽던 것): 앞 글자가 한글이면 시·도 이름 뒤('서울성동구')일 때만 */
        if (!wordAt(raw, c, (ctx && ctx.sido) || [])) continue;
        /* 시·도 이름을 함께 썼으면 그 시·도를 먼저(예: '부산 중구') */
        const sdHit = sdIn(flat, g.sido, g.short) ? 1 : 0, cityHit = nm.indexOf(' ') > 0 && flat.indexOf(nm.split(' ')[0].replace(/시$/, '')) >= 0 ? 1 : 0;   // '포항 남구' — 시 이름을 함께 쓰면 그 시의 구(12/26 연속 대화: 여러 남구 중 고르기로 묻던 것)
        const s2 = c.length * 2 + sdHit * 3 + cityHit * 3 + (c === nm.replace(/\s/g, '') ? 1 : 0);
        if (!best || s2 > best.sc) best = { sc: s2, code: g.code, name: nm, sido: g.sido, short: g.short, bare: c === bare && c !== nm.replace(/\s/g, '') };
      }
    }
    /* 시·군·구 이름이 없으면 널리 쓰는 동네 이름(개체 사전 REGION_ALIAS)으로 — '목동'→양천구, '판교'→성남시 분당구 */
    /* 낱말 머리에서만('질문 정리'의 '문정'은 아님), 시·도를 함께 썼으면 그 시·도의 구만('부산 송도'는 인천 연수구가 아님) — Codex P2 */
    /* 공식 이름이 여러 곳인데 한 곳으로만 읽던 말('서면'·'금호동'): 널리 쓰는 곳을 첫 후보로 고르게(1/2) */
    let AMB2 = false; if (!best && PRD && PRD.bare && !((ctx && ctx.sido) || []).some(s => sdIn(flat, s.name, s.short))) for (const [w, first] of [['서면', '26230'], ['금호동', '11200']]) {
      const m = new RegExp(`(?:^|[^가-힣A-Za-z0-9])${w}(?![가-힣]*[읍면동리가](?:\\s|$))([\\s\\S]*)$`).exec(raw); if (!m || (w === '서면' && !PLACE_CTX.test(m[1]))) continue;
      const cs = [first].concat(((PRD.bare(w, ctx) || {}).codes || []).filter(c => c !== first)).map(c => sgg.find(x => String(x.code) === c)).filter(Boolean); if (cs.length < 2) continue;
      AMB2 = true; out.cityChoice = { name: w, amb: 1, place: 1, districts: cs.map(g => ({ code: g.code, name: g.name, sido: g.sido, short: g.short })), lab: cs.map(g => `${String(g.name).indexOf(' ') > 0 ? g.name : `${g.short || g.sido} ${g.name}`}${g.code === first && w === '서면' ? ' 부전동·전포동' : ' ' + w}`) }; break; }
    if (!best && !AMB2) {
      const said = ((ctx && ctx.sido) || []).filter(s => sdIn(flat, s.name, s.short)).map(s => s.name);
      const cities = [...new Set(sgg.map(x => String(x.name || '')).filter(n => n.indexOf(' ') > 0).map(n => n.split(' ')[0]))].filter(c => flat.indexOf(c.replace(/시$/, '')) >= 0);
      for (const [w, nm] of REGION_ALIAS) {
        if (!new RegExp('(^|[^가-힣A-Za-z0-9])' + w).test(raw)) continue;
        const g = sgg.find(x => String(x.name || '').replace(/\s/g, '') === nm.replace(/\s/g, ''));
        if (!g || (said.length && said.indexOf(g.sido) < 0)) continue;
        /* 시 이름(수원·성남·고양…)을 함께 썼으면 그 시의 구만 — '수원 ○○동'을 성남시 구로 읽지 않음(Codex P2) */
        if (cities.length && !cities.some(c => String(g.name).indexOf(c + ' ') === 0)) continue;
        best = { code: g.code, name: g.name, sido: g.sido, short: g.short }; break;
      }
    }
    /* 그래도 없으면 법정동 사전(assets/home-query.js · bjd.json, 불러온 화면만): '청담동'·'성수동' → 그 동의 구(하나로 정해질 때만) */
    if (!best && !AMB2 && root.JDJ_HQ && root.JDJ_HQ.DICT) {
      try { const HR = root.JDJ_HQ.region(raw, root.JDJ_HQ.DICT), codes = [...new Set(HR.dongs.map(d => d.code).concat(HR.gus.map(g => g.code)))];
        if (codes.length === 1 && !HR.amb.length) { const g = sgg.find(x => x.code === codes[0]); if (g) best = { code: g.code, name: g.name, sido: g.sido, short: g.short }; } } catch (e) {}
    }
    /* 생활권·신도시 이름(PLACE_ALIAS — '상무지구'·'위례'·'광교'): 시·군·구 이름을 따로 말하지 않았으면(또는 '광주'처럼 꼬리 뗀 이름만) 그 생활권의 시·군·구로.
       여러 시·군·구에 걸치면 한 곳으로 정하지 않고 고르게(cityChoice) · 결과 out.place 에 법정동 목록·출처 */
    { const PL = AMB2 ? null : placeOf(raw);
      if (PL) {
        const opts = PL.opts.map(o => { const g = sgg.find(x => x.code === o.code); return g ? { code: g.code, name: g.name, sido: g.sido, short: g.short, dongs: o.dongs.slice() } : null; }).filter(Boolean)
          /* 다른 시·도·시 이름을 함께 썼으면 그 생활권이 아님('수원 판교'·'부산 위례') — REGION_ALIAS 와 같은 규칙(Codex P2) */
          .filter(o => { const sdS = ((ctx && ctx.sido) || []).filter(x => sdIn(flat, x.name, x.short)).map(x => x.name), cs = [...new Set(sgg.map(x => String(x.name || '')).filter(n => n.indexOf(' ') > 0).map(n => n.split(' ')[0]))].filter(c => flat.indexOf(c.replace(/시$/, '')) >= 0);
            return (!sdS.length || sdS.indexOf(o.sido) >= 0) && (!cs.length || cs.some(c => String(o.name).indexOf(c + ' ') === 0)); });
        const inO = best && opts.find(o => o.code === best.code), weak = !best || best.bare || best.sc == null || (PL.old && !opts.some(x => x.sido === best.sido));
        if (opts.length) {
          out.place = { w: PL.w, opts: inO ? [inO] : opts, wide: PL.wide, src: PL.src, old: PL.old };
          if (inO) best = { code: inO.code, name: inO.name, sido: inO.sido, short: inO.short };
          else if (weak && opts.length === 1) best = { code: opts[0].code, name: opts[0].name, sido: opts[0].sido, short: opts[0].short };
          else if (weak) { best = null; out.cityChoice = { name: PL.w, amb: 1, place: 1, districts: opts.map(g => ({ code: g.code, name: g.name, sido: g.sido, short: g.short })), lab: opts.map(g => `${String(g.name).indexOf(' ') > 0 ? g.name : `${g.short || g.sido} ${g.name}`} ${g.dongs.join('·')}`.trim()) }; }
          else delete out.place;
        }
      }
    }
    /* 시·도 없이 여러 시·도에 같은 이름이 있는 구만 말하면(남구·중구·강서구·동구…) 한 곳으로 정하지 않고 어느 곳인지 고르게 함
       (Claude 12/14 운영 지역 사전 점검: '남구 아파트 사도 돼?'가 광주 남구로 정해져 규제·시세가 다른 곳으로 계산되던 것) */
    if (best && best.sc != null) {
      const last = String(best.name).split(' ').pop(), city = String(best.name).indexOf(' ') > 0 ? String(best.name).split(' ')[0].replace(/시$/, '') : '';
      const said = sdIn(flat, best.sido, best.short) || (city && flat.indexOf(city) >= 0);
      const same = said ? [] : sgg.filter(g => String(g.name || '').split(' ').pop() === last).sort((a, b) => String(a.code).localeCompare(String(b.code)));
      if (same.length > 1 && /(구|군)$/.test(last)) {   // 군도(고성군: 강원·경남 — 대표 12/26 09:38 '같은 종류의 이름이 전국에 더 있는지')
        out.cityChoice = { name: last, amb: 1, districts: same.map(g => ({ code: g.code, name: g.name, sido: g.sido, short: g.short })),
          lab: same.map(g => String(g.name).indexOf(' ') > 0 ? String(g.name) : `${g.short || g.sido} ${g.name}`) };
        best = null;
      }
    }
    /* '광주'·'광주시'는 광주광역시(전남광주통합특별시의 동·서·남·북·광산구)와 경기 광주시 두 곳 — 하나로 정하지 않음(대표 12/26 09:38 운영: '광주 오피스텔 2억'을
       경기 광주시로만 답하던 것). '광주광역시'·광주 구 이름 → 광주광역시 구 고르기, '경기 광주'·곤지암·오포 등 경기 광주 동네 → 경기 광주시, 그 밖엔 두 곳 중 고르게 */
    if (!ofG) { const G2 = gwangjuOf(raw, flat, best, sgg);
      if (G2) { if (G2.pick) best = G2.pick; else { best = null; out.cityChoice = G2.choice; } } }
    if (best) out.region = { code: best.code, name: best.name, sido: best.sido, short: best.short };
    else if (!out.cityChoice) {
      const choice = cityDistrictChoice(raw, sgg, (ctx && ctx.sido) || []);
      if (choice) out.cityChoice = choice;
    }
    const sd = ((ctx && ctx.sido) || []).find(s => flat.indexOf(s.short) >= 0 || flat.indexOf(String(s.name).replace(/\s/g, '')) >= 0) || (best ? null : ((ctx && ctx.sido) || []).find(s => sdIn(flat, s.name, s.short)));
    if (sd) out.sido = sd.name; else if (best) out.sido = best.sido;
    if (out.cityChoice && out.cityChoice.gj) delete out.sido;   // '광주'만 — 광주광역시인지 경기 광주시인지 모름(시·도도 정하지 않음)
    const incomes = ms0.flatMap((m, i) => {
      const label = raw.slice(i ? ms0[i - 1].i + ms0[i - 1].s.length : 0, m.i);
      const income = out.moneys[i].role === 'income';
      const spouse = /(?:배우자|남편|아내|와이프|부인|신랑)\s*(?:의|은|는)?\s*(?:(?:연\s*)?(?:소득|연봉)(?:은|는|이|가)?)?\s*$/;
      const own = /(?:^|[\s,])(?:제|본인|저의|내|저는|나는|본인은)\s*(?:(?:연\s*)?(?:소득|연봉)(?:은|는|이|가)?)?\s*$/;
      const person = spouse.test(label) ? 'spouse' : own.test(label) ? 'own' : '';
      const omitted = ms0.length === 2 && /^(?:cash|price)$/.test(out.moneys[i].role);
      /* '아내는 4천' 처럼 소득·연봉을 생략한 말은 뒤에 현금·대출·저축·물건 값 말이 붙으면 소득이 아니다('4천 모았어요'·'4천 대출'·'4천짜리 차') — #174 PR #291 교차 검증 */
      const tail = raw.slice(m.i + m.s.length, i + 1 < ms0.length ? ms0[i + 1].i : raw.length);
      const notIncome = !/(?:소득|연봉)/.test(label) && /(?:모았|모은|모아|저축|예금|적금|대출|빚|잔액|짜리|현금|자산|보유|있어|있고|있습|있다|있음|가지고|갖고|보증금|전세|월세|매매|집값|투자)/.test(tail);
      return person && (income || omitted) && !notIncome ? [{ person, amount: m.v, income, i }] : [];
    });
    if (incomes.length === 2 && incomes[0].person !== incomes[1].person && incomes.some(x => x.income)) {
      out.incomePair = Object.fromEntries(incomes.map(({ person, amount }) => [person, amount]));
      for (const { i, income } of incomes) {
        if (!income) {
          delete out.money[out.moneys[i].role];
          out.moneys[i].role = 'income';
        }
      }
      out.money.income = out.incomePair.own;
    }
    out.raw = flat;
    return out;
  }

  /** 뽑은 값 → 그 시나리오가 묻는 칸에 넣기. 반환 {a, from} (from 값 '적어 주신 문장') */
  /* 청약 가점 칸(생년월일·혼인·무주택·부양가족·통장 가입일)을 한 문장에서 읽기(300문항 채점 12/5 — 다 적어도 생년월일부터 다시 물었음).
     날짜에 일(日)이 없으면 그달 마지막 날로 봐요(가점이 많아지지 않는 쪽 — 화면 '가정'에 밝힘). 만 30세 전 혼인은 혼인신고일부터 무주택기간(marDate). */
  function cyFill(raw, a, from, F) {
    const f = String(raw || '').replace(/\s/g, ''), Y = y => y.length === 2 ? (+y > 30 ? '19' + y : '20' + y) : y;
    const D3 = (y, m, d) => { y = Y(y); m = +m; if (!(m >= 1 && m <= 12)) return ''; const last = new Date(Date.UTC(+y, m, 0)).getUTCDate(); return `${y}-${String(m).padStart(2, '0')}-${String(d ? Math.min(+d, last) : last).padStart(2, '0')}`; };
    const set = (k, v, note) => { if (v == null || v === '' || (a[k] != null && a[k] !== '')) return; a[k] = v; from[k] = F + (note ? `(${note})` : ''); };
    let m = /(19\d\d|\d\d)년(\d{1,2})월(\d{1,2})일생/.exec(f) || /(19\d\d|\d\d)\.(\d{1,2})\.(\d{1,2})생/.exec(f);
    /* 생일(日)이 없으면 범위만 적어 두고(birthLo~birthHi), 가점이 범위 안에서 달라질 때만 생년월일을 되물어요(대표 기본값 12/5) */
    if (m) set('birth', D3(m[1], m[2], m[3]));
    else if ((m = /(19\d\d|\d\d)년(\d{1,2})월생/.exec(f))) { if (!a.birth) { a.birthLo = D3(m[1], m[2], 1); a.birthHi = D3(m[1], m[2]); } }
    else if ((m = /(19\d\d|\d\d)년생/.exec(f))) { if (!a.birth) { a.birthLo = `${Y(m[1])}-01-01`; a.birthHi = `${Y(m[1])}-12-31`; } }
    if (/(미혼|싱글|결혼안|혼인안|결혼은안|아직결혼)/.test(f)) set('married', 'n');
    else {
      const mm = /(\d{4}|\d\d)년(\d{1,2})월(?:(\d{1,2})일)?(?:에)?(?:결혼|혼인)/.exec(f) || /(?:결혼|혼인)(?:신고)?(?:은|는)?(\d{4})년(\d{1,2})월(?:(\d{1,2})일)?/.exec(f) || /(\d{4})년(?:에)?(?:결혼|혼인)/.exec(f);
      if (mm) { set('married', 'y'); if (!a.marDate) { a.marDate = mm[2] ? D3(mm[1], mm[2], mm[3]) : `${Y(mm[1])}-12-31`; from.marDate = F + (mm[3] ? '' : '(혼인신고일은 그달 마지막 날로 봤어요)'); } }
      else if (/(기혼|결혼했|혼인신고했|신혼|결혼\d+년차|부부)/.test(f)) set('married', 'y');
    }
    if (/(무주택|집이없|집없)/.test(f)) set('homeown', 'n');
    const dp = /부양가족(?:은|이|수)?(\d{1,2})명/.exec(f) || /(\d{1,2})명부양/.exec(f);
    if (dp) set('deps', String(Math.min(9, +dp[1]))); else if (/부양가족(은|이)?(없|0명|없음)/.test(f)) set('deps', '0');
    const ac = /(?:청약통장|통장)(?:은|는|을)?(?:가입)?(?:은|는)?(\d{4})년(\d{1,2})월(?:(\d{1,2})일)?(?:에)?(?:가입)?/.exec(f) || /(\d{4})년(\d{1,2})월(?:(\d{1,2})일)?(?:에)?(?:청약)?통장가입/.exec(f);
    if (ac) set('accd', D3(ac[1], ac[2], ac[3]), ac[3] ? '' : '가입일은 그달 마지막 날로 봤어요');
  }
  /* 일시적 2주택: 한 문장의 '예전 집 산 날'·'새 집 산 날'·'둘 다 서울'을 읽어 처분 기한까지 바로(300문항 채점 12/5 — 다 적어도 산 날부터 다시 물었음).
     날짜는 '새 집'에 가까운 것이 새 집. 일(日)이 없으면 그달·그해 마지막 날(예전 집 1년 조건을 느슨하게 보지 않는 쪽). 서울은 2025.10.16부터 25개 구 전역 조정대상지역 */
  function t2Fill(raw, a, from, F) {
    const f = String(raw || '').replace(/\s/g, ''), ds = [], re = /(20\d\d)년(?:(\d{1,2})월)?(?:(\d{1,2})일)?/g; let m;
    while ((m = re.exec(f))) { const y = +m[1], mo = m[2] ? +m[2] : 12, last = new Date(Date.UTC(y, mo, 0)).getUTCDate(); ds.push({ i: m.index, d: `${y}-${String(mo).padStart(2, '0')}-${String(m[3] ? Math.min(+m[3], last) : last).padStart(2, '0')}`, exact: !!m[3] }); }
    const ni = f.search(/새집|새로산|새아파트|신규주택|이사갈집/); if (!ds.length || ni < 0) return;
    const nd = ds.slice().sort((x, y) => Math.abs(x.i - ni) - Math.abs(y.i - ni))[0], od = ds.filter(x => x !== nd).sort((x, y) => x.d < y.d ? -1 : 1)[0];
    if (!a.newd) { a.newd = nd.d; from.newd = F + (nd.exact ? '' : '(날짜는 그달 마지막 날로 봤어요)'); }
    if (od && !a.acq) { a.acq = od.d; from.acq = F + (od.exact ? '' : '(날짜는 그달·그해 마지막 날로 봤어요)'); }
    const seoul2 = /(둘다서울|모두서울|다서울)/.test(f) || (f.match(/서울/g) || []).length >= 2;
    if (seoul2 && a.newd >= '2025-10-16') { if (!a.oa) { a.oa = 'y'; from.oa = F + '(서울은 2025.10.16부터 조정대상지역)'; } if (!a.na) { a.na = 'y'; from.na = F + '(서울은 2025.10.16부터 조정대상지역)'; } }
  }
  function apply(sc, sl, a0) {
    const a = Object.assign({}, a0 || {}), from = {}, asks = sc.ask || [], has = k => asks.indexOf(k) >= 0, F = '적어 주신 문장';
    const put = (k, v) => { if (v == null || v === '' || !has(k)) return false; a[k] = v; from[k] = F; return true; };
    const M = sl.money || {};
    put('income', M.income); put('wrent', M.wrent);
    if (sc.id === 'rent_to_buy' && M.income != null) {
      if (sl.incomePair) {
        a.incomePair = sl.incomePair;
        put('income', sl.incomePair.own);
      } else {
        delete a.incomePair;
      }
      a.ownIncomeConfirmed = !!sl.incomePair ||
        /^(?:제|내|본인|저의)(?:연)?(?:소득|연봉)/.test(sl.raw || '');
    }
    if (M.wrentNew != null && has('wrent')) { a.wrentNew = M.wrentNew; from.wrentNew = F; }   // 오를 것으로 보는 월세 — 계산은 지금 월세로, 오른 경우는 따로 보여 줘요(확정 조건으로 쓰지 않음)
    if (M.wdep != null && !put('wdep', M.wdep)) { if (M.dep == null) M.dep = M.wdep; } put('pub', M.pub); put('acqp', M.acqp); if (M.acqp != null && sc.id === 'exempt' && a.acqp == null) { a.acqp = M.acqp; from.acqp = F; }   // 비과세 고민: 산 값을 말했으면 비과세가 안 될 때 세금까지(묻지는 않음)
    if (M.salep != null && !put('salep', M.salep)) put('price', M.salep);
    /* '현금 3억'처럼 현금이라고 분명히 말한 금액은 집값 칸으로 넘기지 않아요(engine #174 PR #245 확인 중 발견: 대출 한도 상담에서 '현금 3억' → '3억 원 집이면') */
    if (M.cash != null && !put('cash', M.cash) && !/(현금|가진돈|모은돈|모아둔돈|저축|예금)/.test(String(sl.raw || '').replace(/\s/g, ''))) put('price', M.cash) || put('amt', M.cash);
    put('debt', M.debt);   // 다른 대출 1년 원리금(DSR에 들어가요)
    /* 남겨 둘 돈: 쓸 돈 = 전체 현금 − 남겨 둘 돈(전체 현금은 cashAll 로 따로 — 다시 말해도 두 번 빼지 않게) */
    if (has('cash') && (M.keep != null || (a.keep > 0 && M.cash != null))) {
      const keep = M.keep != null ? M.keep : +a.keep, all = M.cash != null ? M.cash : +(a.cashAll || a.cash || 0);
      a.keep = keep; from.keep = F;
      if (all > keep) { a.cashAll = all; a.cash = all - keep; from.cash = F + '(남겨 둘 돈을 뺐어요)'; }
      else if (all > 0) { a.cashAll = all; a.cash = 0; from.cash = F + '(남겨 둘 돈이 현금과 같거나 많아요)'; }   // 전부 남기면 쓸 돈 0원 — 최대 집값을 보여 주지 않고 두 값을 다시 확인(PR #245)
    }
    if (M.jloan != null) { if (sc.id === 'rent_to_buy') { a.jloan = M.jloan; from.jloan = F; } else if (M.dbal == null) M.dbal = M.jloan; }   // 전세대출 잔액: 전세에서 집 사기는 보증금에서 먼저 갚고, 다른 상담은 지금처럼 기존 대출로
    if (M.dbal != null && has('cash')) { a.dbal = M.dbal; from.dbal = F; }   // 기존 대출 잔액 — 1년 원리금(debt)을 받기 전엔 한도에 넣지 않고 그렇다고 밝혀요
    if (M.dep != null && !put('dep', M.dep)) put('amt', M.dep) || put('cash', M.dep);
    /* 시세를 공시가격으로 쓰지 않아요(종부세는 공시가격 — 300문항 채점 12/5: '시세 25억'을 공시 25억으로 계산했음) */
    /* 예산 고민에서 '8억은 집값이고 현금은 3억이야'처럼 집값과 현금을 함께(또는 '집값'이라고 분명히) 말하면 집값은 살 집 가격(tprice) —
       현금 칸으로 넘기지 않아요(engine #174·#242: 집값 8억을 현금 8억으로 덮어써 최대 13억을 보여 주던 것) */
    if (M.price != null && (sc.id === 'budget' || (sc.id === 'buy_when' && !has('price'))) && (M.cash != null || /(집값|매매가|주택가격|아파트값|짜리)/.test(sl.raw || ''))) { a.tprice = M.price; from.tprice = F; }
    else if (M.price != null) put('price', M.price) || put('salep', M.price) || put('value', M.price) || put('amt', M.price) || put('newprice', M.price) || (!/(시세|매매가|실거래|호가|시가)/.test(sl.raw || '') && put('pub', M.price)) || put('dep', M.price) || put('cash', M.price);
    if (sl.region) put('region', sl.region) || put('work', sl.region);
    if (sl.sido) put('csido', sl.sido);
    if (sl.date) (/(새집|신규|잔금|새아파트)/.test(sl.raw || '') ? ['newd', 'mdate', 'acq', 'end', 'regd'] : ['acq', 'end', 'mdate', 'newd', 'regd']).some(k => put(k, sl.date));
    if (sl.endMonth && has('end') && !a.end) { a.endMonth = sl.endMonth; from.endMonth = F; }
    /* '2017년 6월에 샀는데'처럼 달만 말한 산 날: 그달 말일로(혜택이 생기는 날을 앞당기지 않게 — 보수적으로), 출처에 밝힘 */
    if (sl.endMonth && has('acq') && !a.acq && !has('end') && /(샀|매수|취득|구입|사서|산집|분양받)/.test(sl.raw || '')) { const [yy, mm] = sl.endMonth.split('-').map(Number), last = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); a.acq = `${sl.endMonth}-${String(last).padStart(2, '0')}`; from.acq = F + '(날짜는 그달 말일로 봤어요)'; }
    if (sl.myscore != null && sc.id === 'cy_where') { a.myscore = sl.myscore; from.myscore = F; }
    put('rel', sl.rel); put('deal', sl.deal); put('stage', sl.stage);
    if (sl.zone && sc.id === 'redev_stage') { a.zone = sl.zone; from.zone = F; }
    if (sc.id === 'cy_where') cyFill(sl.raw || '', a, from, F);
    if (sc.id === 'temp2') t2Fill(sl.raw || '', a, from, F);
    if (sc.id === 'acq_tax') { const fr = String(sl.raw || ''); if (/(생애최초|생애첫|생애처음|처음사는집|첫집)/.test(fr)) a.firstBuy = 'y'; if (/(빌라|다세대|연립|도시형)/.test(fr)) a.villa = 'y'; }   // 이어지는 답에서도 기억
    put('own', sl.own); put('kids', sl.kids != null ? String(Math.min(3, sl.kids)) : null); put('newly', sl.newly); put('baby', sl.baby); put('dual', sl.dual);
    if (sl.area) put('over85', sl.area > 85 ? 'y' : 'n');
    /* 양도세 되묻기 칸(must): 주택 수(hh)·실제로 산 기간(rs) — 문장에 있으면 채워요 */
    const must = sc.must || [], flatR = String(sl.raw || '').replace(/\s/g, '');
    if (must.indexOf('hh') >= 0 && a.hh == null) { const hv = sl.houses ? (sl.houses >= 3 ? '3' : String(sl.houses)) : sl.own === 'one' ? '1' : ONE_RX.test(flatR) ? '1' : ''; if (hv) { a.hh = hv; from.hh = F; } }
    /* 종부세·재산세 '1세대 1주택인가요?'(one): 문장에 '한 채·1주택·집 하나'가 있으면 다시 묻지 않음(300문항 채점) */
    if (has('one') && (a.one == null || a.one === '')) { if (sl.houses >= 2) { a.one = 'n'; from.one = F; } else if (sl.houses === 1 || sl.own === 'one' || ONE_RX.test(flatR)) { a.one = 'y'; from.one = F; } }
    if ((must.indexOf('rs') >= 0 || has('rs')) && (a.rs == null || a.rs === '')) { const ry = rsYears(sl.raw || ''), rv = rsWord(sl.raw || ''); if (ry) { a.rs = 'past'; a.rsm = ry.y * 12; a.rsLive = !ry.left; from.rs = F; } else if (rv) { a.rs = rv; from.rs = F; } }
    /* 취득세 '산 뒤 몇 채'(houses): '두 채 있고 하나 더 사면' = 3채 · '세 번째 집' = 3채 · '한 채 있는데 하나 더(계속 가짐)' = 2채 · 일시적·팔 예정 = 2t (300문항 채점 — 그전엔 가진 채 수를 산 뒤 채 수로 읽음) */
    if (has('houses') && (a.houses == null || a.houses === '')) {
      const more = /(하나더|한채더|또사|추가로|더사|더구입|더매수|하나더사)/.test(flatR), nth = /(두|세|네|2|3|4)번째(집|주택|로|아파트)/.exec(flatR);
      const sell = /(일시적|팔예정|팔거|팔건데|처분할|처분예정|팔고|기한안에팔|먼저사)/.test(flatR);
      let hn = 0;
      if (nth) hn = ({ 두: 2, 세: 3, 네: 4, 2: 2, 3: 3, 4: 4 })[nth[1]];
      else if (more) hn = (sl.houses || (ONE_RX.test(flatR) || /(이미|지금)(집이?)?한채|집이?이미한채/.test(flatR) ? 1 : 0)) + 1;
      else if (sl.houses) hn = sl.houses;
      if (hn) put('houses', hn >= 3 ? '3' : hn === 2 ? (sell ? '2t' : '2') : '1');
      else if (sell && /(2주택|두채)/.test(flatR)) put('houses', '2t');
    }
    if (sl.rtype && has('rtype')) { if (sl.rtype === 's') put('rtype', 's4'); else if (a.regd) put('rtype', a.regd >= '2020-08-18' ? 'l10' : 'l8'); }
    if (sl.area) { a.area = sl.area; }
    a._raw = sl.raw || ''; if (sl.houses) a._houses = sl.houses;
    /* 증여 받는 사람 수('자녀 둘에게'·'두 아들'·'2명에게') — 앞 문장에서 말한 값은 유지(비서톡 연속 상담 J14: 둘에게 나눠 준다는 말을 빼고 한 명 기준으로만 계산하던 것) */
    { const gm = /(자녀|아들|딸|자식|애들|아이들)(들)?(둘|셋|두명|세명|2명|3명)|(두|세)(자녀|아들|딸|명의?자녀)|(둘|셋|두명|세명|2명|3명)에게/.exec(String(sl.raw || '')); if (gm) a.gn = /(셋|세|3)/.test(gm[0]) ? 3 : 2; }
    return { a, from };
  }

  /* ---------- 넓은 질문 좁히기(집 찾기) ----------
     상태 st = {sido, gus:[구 이름]|null, gname, area(전용 ㎡)|null, budget:[lo, hi]|null, age(년 이내)|null, station(도보 분)|null} — 값 0 = '상관없어요'(물었음) */
  function narrowInit(sl, D, ctxSido) {
    const st = { sido: sl.sido || ctxSido || '', gus: null, gname: '', area: sl.area || null, budget: null, age: null, station: null };
    const flat = sl.raw || '', G0 = (D.narrow && D.narrow.groups) || {};
    for (const g of Object.keys(G0)) if (flat.indexOf(g) >= 0) { st.gus = G0[g].slice(); st.gname = /^강남(쪽|권)$/.test(g) ? '강남3구' : g; break; }
    if (!st.gus && sl.region) { st.gus = [sl.region.name]; st.gname = sl.region.name; if (!st.sido) st.sido = sl.region.sido; }
    if (st.gus && !st.sido) st.sido = '서울특별시';
    const M = sl.money || {}, v = M.price || M.cash || M.salep;
    if (v) st.budget = /(이상|넘는|넘게|초과)/.test(flat) ? [v, null] : [0, v];
    if (/(신축|새아파트|새집|새로지은)/.test(flat)) st.age = 5; else if (/준신축/.test(flat)) st.age = 10;
    if (/(역세권|역근처|역가까|지하철가까|역앞)/.test(flat)) st.station = 10;
    return st;
  }
  /** 다음에 물을 좁히는 질문 id(이미 아는 값은 건너뜀) · 없으면 '' */
  function narrowNext(D, id, st) {
    const ord = ((D.narrow || {}).order || {})[id] || [];
    const has = { budget: st.budget != null, gu: st.gus != null, age: st.age != null, station: st.station != null };
    return ord.find(k => !has[k] && (st._skip || []).indexOf(k) < 0) || '';
  }
  /** 답 하나 넣기: key, 값(단추 값 또는 직접 입력) */
  function narrowSet(D, st, key, val) {
    const o = Object.assign({}, st);
    if (key === 'budget') { if (Array.isArray(val)) o.budget = val; else { const m = String(val).split('-'); o.budget = [+m[0] || 0, m[1] === '' || m[1] == null ? null : +m[1]]; } }
    if (key === 'gu') { const G0 = (D.narrow && D.narrow.groups) || {}; if (G0[val]) { o.gus = G0[val].slice(); o.gname = val; } else if (val) { o.gus = [val]; o.gname = val; } else { o.gus = []; o.gname = ''; } }
    if (key === 'age') o.age = +val || 0;
    if (key === 'station') o.station = +val || 0;
    return o;
  }
  /* 조건에 맞는 아파트 찾기 = 지도(map/) 단지 필터 그대로(assets/map-core.js danjiList·pick·danjiOk):
     같은 평형 구분(소형·중형·대형), 같은 가격대 칸, 같은 신축·역 거리 조건, 같은 대표 평형, 같은 기본 순서(지도 목록 '거래 많은 순').
     지도는 화면에 보이는 영역의 단지만 줄 세우고, 길잡이는 고른 구(없으면 시·도 전체)를 줄 세워요 — 고르는 규칙은 같아요(tools/guide-same-test.js). */
  const MAPC = () => root.JDJ_MAPC || (typeof require === 'function' ? require('./map-core.js') : null);
  /** 가격 분포 칸 = 지도 가격대 칸 */
  const BUCKETS = () => { const C = MAPC(); return C ? C.PRICES.filter(p => p.id).map(p => [p.lo, p.hi, p.t, p.id]) : []; };
  const dataYear = (IX, year) => year || +(String((IX && IX.updated) || '').slice(0, 4)) || +todayKst().slice(0, 4);
  /** 좁히기 상태 → 지도 필터 값 {size, price, age, station, year} */
  function findOpt(st, IX, year) {
    const C = MAPC();
    return { size: st.area ? C.sizeOf(st.area) : '', price: st.budget ? C.priceId(st.budget[0], st.budget[1]) : '', age: +st.age || 0, station: st.station ? C.STATION : 0, year: dataYear(IX, year) };
  }
  /** 조건 글자(지도 필터 이름 그대로) */
  function findChips(st) {
    const C = MAPC(), z = st.area ? C.SIZES.find(x => x.id === C.sizeOf(st.area)) : null, p = st.budget ? C.priceOf(C.priceId(st.budget[0], st.budget[1])) : null;
    return [st.gname || String(st.sido || '').replace(/특별시|광역시|특별자치시|특별자치도/, ''), z ? `${z.t}(${z.d})` : '', p ? p.t : '', st.age ? `${st.age}년 이내 신축` : '', st.station ? `역 도보 ${C.STATION}분` : ''].filter(Boolean);
  }
  /** '같은 조건으로 지도에서 보기' 주소: 고른 필터 + 결과 단지들 가운데(좌표 중간값) */
  function findMapUrl(st, R, base) {
    const o = R && R.opt ? R.opt : {}, p = new URLSearchParams();
    if (o.size) p.set('sz', o.size); if (o.price) p.set('pr', o.price); if (o.age) p.set('ag', String(o.age)); if (o.station) p.set('sn', '1');
    const pts = ((R && R.rows) || []).filter(r => isFinite(r.lat) && isFinite(r.lng));
    if (pts.length) { const md = a => { const v = a.slice().sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; }; p.set('lat', md(pts.map(r => r.lat)).toFixed(5)); p.set('lng', md(pts.map(r => r.lng)).toFixed(5)); p.set('z', '14'); }
    return (base || '') + 'map/' + (p.toString() ? '?' + p.toString() : '');
  }
  /** units(점수 자료 sNN.json) + xy(sNN_xy.json 의 xy — 지도와 같이 좌표 있는 단지만) → 조건에 맞는 단지(대표 평형 하나씩) · 가격대 분포 · 예시(거래 많은 순) */
  function findHomes(units, IX, st, MC, year, xy, sd) {
    const C = MAPC(), sgg = (IX && IX.sgg) || {}, nameOf = c => (sgg[c] || {}).name || '', months = (IX && IX.months) || [];
    const opt = findOpt(st, IX, year), o0 = Object.assign({}, opt, { price: '' });
    const list = xy ? C.danjiList(units, xy, sd || '') : [...MC.groupDanji(units || []).values()].map(d => { const f = (d.bands.find(u => u[9] && typeof u[9] === 'object') || [])[9] || {}; return Object.assign({}, d, { by: f.by || null, hh: f.hh || null, sub: f.sub != null ? f.sub : null, subs: f.subs || '' }); });
    const base = [], rows = [];
    for (const d of list) {
      if (st.sido && (sgg[d.code] || {}).sido && sgg[d.code].sido !== st.sido) continue;
      if (st.gus && st.gus.length && st.gus.indexOf(nameOf(d.code)) < 0) continue;
      const b0 = C.pick(d, months, o0); if (!b0) continue;
      base.push(b0);
      const b = opt.price ? C.pick(d, months, opt) : b0; if (!b) continue;
      rows.push({ d, b, u: b.u, code: d.code, gu: nameOf(d.code), dong: d.dong, apt: d.apt, jibun: d.jibun, key: d.key, band: b.band, price: b.price, at: b.at, n: d.n, by: d.by, sub: d.sub, subs: d.subs || '', lat: d.lat, lng: d.lng });
    }
    rows.sort((a, b) => b.n - a.n);   // 지도 단지 목록 기본 순서('거래 많은 순')와 같음(같으면 자료 순서 그대로)
    const dist = BUCKETS().map(x => ({ t: x[2], lo: x[0], hi: x[1], id: x[3], n: base.filter(b => C.priceOk(x[3], b.price)).length }));
    const ps = rows.map(r => r.price).filter(v => v > 0).sort((a, b) => a - b), med = ps.length ? ps[Math.floor(ps.length / 2)] : null;
    return { all: base.length, n: rows.length, rows, dist, ex: rows.slice(0, 5), lo: ps[0] || null, hi: ps[ps.length - 1] || null, med, opt, noXY: !xy };
  }
  /** 데이터를 받기 전, 공개 구 평당가(index.json)로 바로 보여 줄 수 있는 구별 예시 가격 */
  function guPreview(IX, st) {
    const out = [], area = st.area || 84;
    for (const c of Object.keys((IX && IX.sgg) || {})) {
      const g = IX.sgg[c]; if (st.sido && g.sido !== st.sido) continue; if (st.gus && st.gus.length && st.gus.indexOf(g.name) < 0) continue;
      const ppy = Array.isArray(g.s) && g.s.length ? g.s[g.s.length - 1] : 0; if (!(ppy > 0)) continue;
      out.push({ code: c, name: g.name, price: Math.round(ppy * area / 3.3058 / 100) * 100, ppy });   // 엔진 평당가 → 금액은 엔진과 같은 3.3058(왕복이 원래 금액과 같게)
    }
    return out.sort((a, b) => b.price - a.price);
  }

  /* ---------- 대화(채팅)로 묻고 답하기 — 규칙 기반(AI 없음) ----------
     st = {id, a(답), from, nf(집 찾기 좁히기 상태), asked(지금 물은 칸), skip:[칸], tries(못 알아들은 횟수), done}
     흐름: chatStart(첫 문장) → [UI: 카드 계산 quick / findHome] → chatNext(다음 질문 하나) → 사용자 답 → chatAnswer → … */
  const SKIP_RX = /(몰라|모르겠|상관\s*없|아무거나|패스|건너|넘어가|글쎄|생각\s*안\s*해|없어요\s*$|잘\s*모름)/;
  const YES_RX = /^(네|예|응|어|맞아|맞아요|그래|그렇|있어|있어요|받을|받아야|필요|좋아|원해)/, NO_RX = /^(아니|아뇨|없어|없어요|안\s|안해|필요\s*없|싫어|괜찮아)/;
  const BARE_MONEY_RX = /^[\d.,]+(억|천|천만|만|백만)?([\d.,]+(천|천만|만|백만)?)?(원|만원)?(정도|쯤)?(이요|이에요|예요|입니다|이야|요)?[.!]?$/;   // '7천'·'5천만 원 정도요' — 금액만 말한 답
  const RECAP_RX = /(다시(한번|한번만)?(알려|계산|보여|정리|말해|얘기|설명)|정리해(줘|주세요|줄래)|(그래서|결국|그럼)(얼마|필요한돈|내가필요한)|필요한돈(이|은)?(얼마|다시)|총(얼마|정리))/;
  const PRICE_K = ['price', 'cash', 'salep', 'acqp', 'value', 'amt', 'newprice', 'dep', 'pub', 'kb', 'wdep'];
  function setCityChoice(st, sc, slots) {
    if (sc.ext || sc.id === 'find_home' || !(sc.ask || []).includes('region')) return false;
    if (slots.region) delete st.cityChoice;
    if (!slots.cityChoice) return false;
    st.cityChoice = slots.cityChoice;
    delete st.a.region;
    delete st.from.region;
    st.skip = st.skip.filter(k => k !== 'region');
    st.done = false;
    return true;
  }
  /* calc #385: 대화 거래 범위(assets/asst-deal-scope.js — AI 비서와 같은 규칙). 상가·건물·토지·오피스텔 매수나 전세·월세 보증금(임차) 문장이면
     주택 매매 대출 시나리오(대출 한도·예산·특례대출 등)로 계산하지 않음 — 길잡이(solve/·첫 화면)도 확인 방법·조건부 안내 카드(INFO scope_loan)로 */
  const DSC = () => root.JDJ_DSCOPE || (typeof require === 'function' ? (() => { try { return require('./asst-deal-scope.js'); } catch (e) { return null; } })() : null);
  /* 대출 기본 가정 금리 하나(calc #385 H1 — 계산 카드 4% vs AI 본문 4.5%): 대출 계산기 엔진(loan-core ctx) 기본값을 계산 카드·이자 안내·AI 도구가 함께 씀 */
  const LOAN_DEF = () => root.JDJ_LOAN || (typeof require === 'function' ? (() => { try { return require('./loan-core.js'); } catch (e) { return null; } })() : null);
  /* 금리가 오르면 이자가 얼마나 느는지 묻는 말 — 오른 폭·대출 금액만으로 하는 단순 이자 계산(부동산 종류와 무관) */
  const RATE_RISE_Q = f => /(금리|이자율|이율)/.test(f) && /(오르|올라|오를|인상|상승|뛰|올리)/.test(f) && (/(얼마|늘|증가|부담|더내|더나가|차이|몇)/.test(f) || /(오르면|올라가면|오른다면|인상되면|올리면)(요|\?|？)?$/.test(f.replace(/[.!]+$/, ''))) && !/(한도|LTV|DSR|빌릴|빌려|얼마까지)/i.test(f);   // '…금리 1%p 오르면?'처럼 묻는 말 없이 끝나도(운영 점검 12/20)
  /** 금리 인상 이자 계산의 대출 금액 — 공용 금액 역할 표에서 기존 대출(잔액) 또는 대출 원금(원리금·납입액·소득·매매가 아님) */
  const ratePrincipal = t => { const D = DSC(); if (!D || !D.amountsOf) return null; try { const am = D.amountsOf(t, { moneys, extract }); return am.filter(a => a.role === 'debt' && !a.unclear).pop() || D.principalOf(t, { moneys, extract }); } catch (e) { return null; } };
  const DEF_RATE = () => { const D = DSC(); return D && D.defRate ? D.defRate(LOAN_DEF()) : 4; };
  /** 문장에 기존 대출 매달 납입액·1년 원리금(공용 표 debtMon·debtPay)이 있나 */
  const existingPay = t => { const D = DSC(); if (!D || !D.amountsOf) return false; try { const am = D.amountsOf(t, { moneys, extract }); return am.some(a => a.role === 'debtMon' || a.role === 'debtPay') && !am.some(a => a.role === 'payCap'); } catch (e) { return false; } };   // 감당할 상환액을 함께 말하면 역산 그대로(ChatGPT 12/20 06:33)
  /** 이자·원리금 계산의 원금 — 금액 역할 공용 표(asst-deal-scope principalOf). 1년 원리금·매달 납입액·소득 등이면 null */
  const loanPrincipal = t => { const D = DSC(); if (!D || !D.principalOf) { const m0 = moneys(String(t || ''))[0]; return m0 || null; } try { return D.principalOf(t, { moneys, extract }); } catch (e) { return null; } };
  /* 대출을 '묻는' 말만('대출 얼마·가능·한도·몇 프로') — '아 전세대출은 4억이야'처럼 가진 대출 금액을 고치는 말은 아님(전세→매매 상담 정정 그대로) */
  const LOAN_Q = f => (/(한도|LTV|DSR|빌릴|빌려|몇프로|몇퍼센트)/i.test(f) || /(대출|융자|담보)\S{0,6}(얼마|가능|되나|될까|되요|돼요|돼\?|되\?|나와|나올|나오|받을|받으|받아|몇|어떻게|\?)/.test(f))
    && !/(월상환|원리금|상환액|이자(가|는)?얼마|이자차이|금리(가|는)?(얼마|오르|내리))/.test(f) && !/(정정|잔액|잔금)/.test(f);
  function scopeOfText(t) { const DS = DSC(); if (!DS) return null; try { const st = DS.read([String(t || '')], { G: API }); return DS.blockOf(st) ? st : null; } catch (e) { return null; } }
  /** 글에서 '빌릴 돈'(nloan) 금액과 바로 붙은 대출 낱말만 지운 글 */
  function newLoanOut(text, slots) {
    const raw = spokenFix(String(text || '').replace(/\s+/g, ' ').trim()).text, L = (slots && slots.moneys) || []; if (!L.some(x => x.role === 'nloan')) return String(text || '');
    const ms = moneys(raw); if (ms.length !== L.length) return String(text || '');
    let out = '', at = 0; ms.forEach((m, i) => { if (L[i].role !== 'nloan') return;
      out += raw.slice(at, m.i).replace(/(?:(?:주택\s*)?담보\s*)?(?:대출|주담대|융자|원금)\s*(?:원금|금액|금|한도)?\s*(?:은|는|이|가|도|을|를|로|으로)?\s*(?:총|약|딱|한|최대|대략)?\s*$/, ' ');
      at = m.i + m.s.length; const a = /^\s*(?:원)?\s*(?:을|를|만|정도|쯤)?\s*(?:대출|주담대|융자)/.exec(raw.slice(at)); if (a) at += a[0].length; });
    return out + raw.slice(at);
  }
  function chatStart(text, D, ctx, mem) {
    const r = classify(text, D, ctx);
    if (r.top && DSC() && DSC().HOUSE_LOAN_SC[r.top.id] && LOAN_Q(String(text || '').replace(/\s/g, '')) && scopeOfText(text)) { r.blocked = r.top.id; r.top = null; }   // calc #385 — 대출을 묻는 말만(상가 취득세·부대비용 질문은 그대로)
    if (!r.top) return { id: '', a: {}, from: {}, r, skip: [], tries: 0 };
    const sc = D.sc.find(x => x.id === r.top.id);
    const st = { id: sc.id, a: {}, from: {}, skip: [], tries: 0, alts: r.alts.map(x => x.id) };
    (sc.ask || []).forEach(k => { if (mem && mem.m && mem.m[k] != null) { st.a[k] = mem.m[k]; st.from[k] = mem.from[k]; } });
    const ap = apply(sc, r.slots, st.a); st.a = ap.a; Object.assign(st.from, ap.from);
    /* 말한 새 대출 금리('금리 4.5%로')는 계산 카드에도 — AI 본문(loan_limit rate)과 같은 금리. 기존 대출 금리는 넣지 않음(calc #385 H1) */
    if ((sc.ask || []).indexOf('lrate') >= 0 && st.a.lrate == null) { const D = DSC(), rt = D && D.ratesOf ? D.ratesOf(text).nw : null; if (rt != null) { st.a.lrate = rt; st.from.lrate = '대화'; } }
    /* 기존 대출이 있다는데 1년 원리금을 모르면(잔액만·기존 금리만) 계산 카드 제목을 '빌릴 수 있어요'가 아니라 담보(LTV) 상한·소득 기준 확정 전으로(ChatGPT 12/20 06:33) */
    /* 새로 빌릴 돈('주담대 3억 받으면')은 '기존 대출 있음'이 아님 — 그 말만 걷어 낸 나머지 글로 기존 대출을 판단('빚이 있어요. 주담대 3억 받으면'의 빚은 남음) */
    const restT = newLoanOut(text, r.slots);
    { const D = DSC(); if (D && D.debtUnknown && D.HOUSE_LOAN_SC[sc.id]) { try { const SM = (r.slots && r.slots.money) || {}; if (D.debtUnknown(D.read([restT], { G: API })) || (SM.dbal != null && SM.debt == null)) st.a.debtUnk = 1;   /* 잔액만 말하고 한 해 원리금은 모르는 경우도 */ } catch (e) { /* 읽기 실패 — 표시만 생략 */ } } }
    setCityChoice(st, sc, r.slots);
    if (sc.id === 'find_home') st.nf = narrowInit(r.slots, D, '');
    else if (XB(sc)) st.nf = root.JDJ_GBUDGET.init(sc.id, r.slots, D);   // 보유 현금 + 대출로 살 수 있는 서울 아파트(assets/guide-budget.js)
    else if (sc.ext === 'redev' && root.JDJ_GREDEV) st.nf = root.JDJ_GREDEV.init(sc.id, r.slots, D);   // 재개발 예산·재건축 몸테크(assets/guide-redev.js)
    return st;
  }
  /* ext 시나리오: 'budget' = assets/guide-budget.js(JDJ_GBUDGET), 'redev' = assets/guide-redev.js(JDJ_GREDEV) */
  const XB = sc => sc && sc.ext === 'budget' ? root.JDJ_GBUDGET || null : null;
  const condOk = (sc, a, k) => { const c = (sc.cond || {})[k]; return !c || c.slice(1).indexOf(String(a[c[0]])) >= 0; };
  /** 다음에 물을 것 하나: {key, q, quick:[[값, 글자]]} · 더 물을 게 없으면 null. card = 지금 카드(quick 결과)로 '정확히 계산됐으면' 그만 묻기 */
  function chatNext(st, D, Q) {
    const sc = D.sc.find(x => x.id === st.id); if (!sc) return null;
    if (sc.id === 'find_home') { const k = narrowNext(D, sc.id, st.nf || {}); if (!k) return null; const q = D.narrow.q[k]; return { key: k, nf: 1, q, quick: q.opts.slice() }; }
    if (XB(sc)) return root.JDJ_GBUDGET.chatQ(sc.id, st.nf || {});
    if (sc.ext === 'redev' && root.JDJ_GREDEV) return root.JDJ_GREDEV.chatQ(sc.id, st.nf || {});
    const known = k => st.a[k] != null && st.a[k] !== '';
    /* 결과를 크게 바꾸는 조건(must — 양도세: 주택 수·실제로 산 기간·살 때 조정대상지역)은 계산이 끝나도 먼저 되물어요(대표 실사용 12/4 18:20) */
    const mk = (sc.must || []).find(k => D.q[k] && !known(k) && st.skip.indexOf(k) < 0 && !(k === 'adj' && st.a.region) && !(k === 'rs' && (st.a.hh === '2' || st.a.hh === '3')));   // 다주택이면 실거주 기간은 비과세·거주 공제에 쓰이지 않아요
    if (mk) { const q = D.q[mk]; return { key: mk, q, must: 1, quick: (q.type === 'choice' ? q.opts.slice() : q.type === 'yesno3' ? [['y', '네'], ['n', '아니요']] : (q.quick || []).slice()).concat([['?', '잘 모르겠어요']]) }; }
    if (st.cityChoice && !known('region') && D.q.region && !st.skip.includes('region')) {
      const { name, districts, amb, lab } = st.cityChoice;
      return {
        key: 'region', awaitingDistrict: 1,
        q: { ...D.q.region, t: amb ? `어느 지역의 ${name}인가요? 같은 이름의 구가 여러 곳에 있어서, 지역에 따라 규제나 시세가 달라요.` : `${name} 안에서 어느 구인가요? 구에 따라 규제나 시세가 달라요.` },
        quick: districts.map((g, i) => ['region:' + g.code, amb ? lab[i] : g.name.slice(name.length).trim()])
      };
    }
    if (Q && Q.exact) return null;
    const CYF = ['birth', 'married', 'homeown', 'deps', 'accd'];
    const cand = ((Q && Q.need) || []).concat(sc.ask || []).filter((k, i, arr) => arr.indexOf(k) === i && D.q[k] && !known(k) && st.skip.indexOf(k) < 0 && condOk(sc, st.a, k)
      && !(k === 'adj' && st.a.region) && !(st.a.myscore != null && CYF.indexOf(k) >= 0) && D.q[k].type !== 'houses');
    const k = cand[0]; if (!k) return null;
    const q = sc.id === 'wolse_conv' && k === 'dep' ? Object.assign({}, D.q[k], { t: '비교할 전세 보증금은 얼마인가요?' }) : D.q[k], skipB = [['?', q.type === 'yesno3' ? '잘 모르겠어요' : '몰라요·건너뛰기']];   // 월세 보증금을 이미 말했는데 '지금 보증금'을 되묻는 것처럼 들리던 것(engine #174 PR #281)
    let quick = [];
    if (q.type === 'choice') quick = q.opts.slice();
    else if (q.type === 'yesno') quick = [['y', '네'], ['n', '아니요']];
    else if (q.type === 'yesno3') quick = [['y', '네'], ['n', '아니요']];
    else if (q.type === 'money') quick = (k === 'income' ? [[5000, '5천만 원'], [7000, '7천만 원'], [10000, '1억 원']] : k === 'wrent' ? [[50, '50만 원'], [100, '100만 원'], [150, '150만 원']] : k === 'debt' || k === 'senior' || k === 'gdebt' || k === 'prior' ? [[0, '없어요']] : [[30000, '3억'], [50000, '5억'], [100000, '10억'], [150000, '15억']]);
    else if (q.type === 'sido') quick = [['서울특별시', '서울'], ['경기도', '경기'], ['인천광역시', '인천']];
    return { key: k, q, quick: quick.concat(q.opt || q.def != null || q.type === 'yesno3' ? skipB : []) };
  }
  /** 집 여러 채(houses 칸)는 말풍선 단추로 못 받아 chatNext 가 건너뛰어요 — 대신 '한 집씩 문장으로' 직접 묻는 말(비서톡 연속 상담 engine #239 J05·#241).
      규칙 카드만 보여 주고 '계산했어요'로 끝내지 않게. 말씀하신 채 수(세 채 등)를 다 받았고 거주 기간도 확인됐으면 null(engine #168 10:50Z — 세 채 중 두 채만으로 결과 확정 금지). */
  function houseAsk(st, D, Q) {
    const sc = D.sc.find(x => x.id === st.id); if (!sc || (Q && Q.exact)) return null;
    const k = (sc.ask || []).find(x => D.q[x] && D.q[x].type === 'houses'); if (!k) return null;
    const L = Array.isArray(st.a[k]) ? st.a[k] : [], decl = Math.min(3, Math.max(2, +st.a._decl || +st.a._houses || 2));
    /* 거주 기간을 모르는 집이 있으면 그것부터(현재 사는 집·전세 준 집 모두 — 지금 산다는 말만으로 산 날부터 쭉 산 것으로 보지 않음) */
    const ra = L.find(h => h && h.rmAsk);
    if (ra) return { key: k, got: L.length, rs: ra.name, t: `${L.map(houseLine).join(' / ')} — 받았어요. ${ra.name}집에 실제로 사신 기간을 알려 주시겠어요?${ra.live ? ' 지금 살고 계시면 들어가 사신 날(연·월)을, ' : ' 예전에 사셨다면 몇 년 사셨는지, '}산 적이 없으면 ‘산 적 없어요’라고 해 주세요.`,
      quick: ra.live ? [['~' + ra.name + '집은 산 날부터 쭉 살고 있어요', '산 날부터 쭉 살아요'], ['~' + ra.name + '집에는 2025년 3월부터 살고 있어요', '예: 들어간 연·월 적기']] : [['~' + ra.name + '집은 산 적 없어요', '산 적 없어요'], ['~' + ra.name + '집에 전세 주기 전 3년 살았어요', '예: 산 햇수 적기']] };
    if (L.length >= decl) return null;
    if (L.length >= 1) return { key: k, got: L.length, t: `${L.map(houseLine).join(' / ')} — 받았어요.${decl > 2 ? ` ${decl}채 중 ${L.length}채를 받았어요.` : ''} 다른 집도 산 때·산 가격·지금 시세와, 사는 집인지 알려 주시겠어요?`, quick: [['~' + 'ABC'[L.length] + '집 2020년 8월 8억에 샀고 지금 9억, 세 줬고 산 적 없어요', '예: 다른 집 조건 적기']] };
    return { key: k, t: '먼저 한 집만이라도 산 때(연·월)·산 가격·지금 시세와, 지금 살고 있는 집인지(살았다면 언제부터) 알려 주시겠어요?',
      quick: [['~A집 2015년 6월 6억에 사서 지금 15억, 산 날부터 쭉 살고 있어요', '예: 한 집 조건 적기']] };
  }
  /** 받은 집 한 줄: 'A집: 2015년 6월 6억 원에 삼 → 지금 15억 원 · 사는 집(2025년 3월부터)' */
  function houseLine(h) {
    const [y, m] = String(h.acq || '').split('-');
    const res = h.rmAsk ? (h.live ? '사는 집(언제부터인지 확인 필요)' : h.rented ? '세 준 집(산 적 있는지 확인 필요)' : '거주 여부 확인 필요')
      : h.live ? `사는 집${h.rs0 ? `(${+h.rs0.slice(0, 4)}년${h.rsGuess ? '(달 모름)' : ' ' + (+h.rs0.slice(5, 7)) + '월'}부터)` : h.rm ? `(${Math.floor(h.rm / 12)}년 ${h.rm % 12}개월)` : ''}` : h.rented ? `세 준 집${h.rm ? `(전에 ${Math.round(h.rm / 12)}년 거주)` : '(산 적 없음)'}` : h.rm ? `산 기간 ${Math.round(h.rm / 12)}년` : '산 적 없음';
    return `${h.name || 'A'}집: ${y}년${h.mGuess ? '(달 모름)' : ' ' + (+m) + '월'} ${won(h.acqp)}에 삼 → 지금 ${won(h.price)} · ${res}`;
  }
  /* 거주(실제로 산 기간) 문장 읽기 — 현재 거주라는 말만으로 산 날부터 전부 산 것으로 보지 않아요(engine #168 10:50Z ①) → { rm(개월)|null, rs0(전입일)|null, live, never, ask } */
  function houseRes(t, h, today) {
    const f = String(t || '').replace(/\s/g, ''), Y = +String(today || todayKst()).slice(0, 4), out = { rm: null, rs0: null, ask: false };
    const never = /(산적(이)?없|살아본적없|살지않았|거주한적(이)?없|거주안했|안살았|실거주안|들어가산적없|거주하지않)/.test(f);
    const live = !never && /(살고있|살아요|사는집|실거주중|거주중|거주하고|들어와살|들어가살고|지금살)/.test(f);
    if (never) { out.rm = 0; out.never = 1; out.live = 0; return out; }
    if (/(산날부터|사자마자|취득때부터|취득일부터|살때부터|처음부터|쭉살|계속살|줄곧살)/.test(f) && h && okDate(h.acq)) { out.rs0 = h.acq; }
    const ys = /((?:19|20)\d{2})년(?:(\d{1,2})월)?(?:(\d{1,2})일)?(?:에|부터)?(?:들어|입주|전입|이사|살|거주|실거주)/.exec(f), rel = /(작년|재작년|올해|올초|지난해)(?:(\d{1,2})월)?(?:에|부터)?(?:들어|입주|전입|이사|살|거주)/.exec(f);
    if (!out.rs0 && ys) { const mo = ys[2] ? +ys[2] : 0; if (mo > 12 || (ys[2] && mo < 1)) { out.bad = 'rmonth'; return out; } out.rs0 = `${ys[1]}-${String(mo || 1).padStart(2, '0')}-${String(ys[3] ? +ys[3] : 1).padStart(2, '0')}`; out.rsGuess = !ys[2]; }
    else if (!out.rs0 && rel) { const yy = rel[1] === '재작년' ? Y - 2 : /작년|지난해/.test(rel[1]) ? Y - 1 : Y, mo = rel[2] ? +rel[2] : 0; out.rs0 = `${yy}-${String(mo || 1).padStart(2, '0')}-01`; out.rsGuess = !mo; }
    const ry = rsYears(t);
    if (ry && !out.rs0) { out.rm = ry.y * 12; out.live = ry.left ? 0 : live ? 1 : 0; }
    if (out.rs0) { if (out.rs0 > String(today || todayKst())) { out.bad = 'rfuture'; return out; } out.live = 1; out.rm = Math.max(0, Math.floor(diffD(out.rs0, today || todayKst()) / 30.4375)); }
    if (out.rm == null) { out.live = live ? 1 : 0; out.ask = true; }
    return out;
  }
  /** 여러 채 정리 순서를 묻는 중(앞 계산 multi_order 또는 이어지는 주제 order)에 '2015년 6월 6억에 사서 지금 15억, 2020년부터 살고 있어요' 같은 집 한 채 문장 → 다음 길잡이 상태
      (engine #239 J05 — 받은 집은 다시 묻지 않고, 말씀하신 채 수가 되면 같은 엔진 S.multiOrder 로 순서별 양도세 계산).
      engine #168 10:50Z 고침: ① 현재 거주=취득일부터 전부 거주로 보지 않음(거주 기간을 따로 묻거나 읽음) ② 0월·13월·미래 날짜는 되묻고, 연도만 쓴 달은 '달 모름'(계산은 그해 1월·12월 두 경우로)
      ③ 3채까지 — 네 번째 집은 덮어쓰지 않고 안내, 고치기는 'A집 …'처럼 집 이름을 붙였을 때만 ④ 지역 이름이 여러 시·도에 있으면(중구·동구) 되묻기.
      돌려줌: { st, house } · 되물을 것만 있으면 { ask:{t, why}, st: null } · 집 문장이 아니면 null */
  function houseIn(t, ctx, last, pend, today) {
    t = String(t || ''); today = today || (ctx && ctx.today) || todayKst();
    /* 전세에서 집 사기 계산이 끝난 뒤 금액만 고치는 말('아 전세대출은 4억이야'·'현금은 1억 5천이야') → 같은 상담을 고친 금액으로 다시 계산
       (대표 12/10 19:49 실제 앱: 계산 뒤 정정하면 집값을 되묻던 것 — engine #168·#174). 한도·세금·시세처럼 새 질문은 그대로 새 상담으로 */
    /* 부부 소득 비교(engine #289) 뒤 '합산 가능하대·합산으로 계산해줘' / '본인 소득만으로' → 같은 상담을 그 소득으로 다시 계산(새 상담 메뉴로 빠지지 않게) */
    const pairState = last && last.sc === 'rent_to_buy' && last.a && last.a.incomePair ? last.a : null;
    const spouseBalance = pairState ? +pairState.spouseDbal || 0 : 0;
    const finishIncome = (state, both) => {
      const { own, spouse } = state.incomePair;
      const a = Object.assign({}, state, { ownIncomeConfirmed: !both, income: both ? own + spouse : own });
      const service = +a.debt || +a.side_debt || 0;
      if (both && a.spouseAnnual != null) a.debt = service + a.spouseAnnual;
      /* 결과 뒤 '본인만으로'·'합산으로' 다시 바꿀 수 있게 두 소득·배우자 대출·본인 원리금을 남겨 둠(engine PR #298 Claude 교차 검증 — 합산 결과 뒤 '본인만'이 메뉴로 빠지던 것) */
      a.pairDone = { own, spouse, ownDebt: service, spouseDbal: +state.spouseDbal || 0, spouseAnnual: state.spouseAnnual == null ? null : +state.spouseAnnual };
      delete a.incomePair;
      delete a.spouseDbal;
      delete a.spouseAnnual;
      delete a.spouseCombinePending;
      return { st: { id: 'rent_to_buy', a, from: { income: '대화' }, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 },
        fix: `${both ? '부부 합산' : '본인'} 연 소득 ${won(a.income)}으로 다시 계산할게요.` };
    };
    const paidOffReply = pairState && pairState.spouseCombinePending &&
      /^(?:이미\s*)?다\s*갚았(?:어요|습니다|어)[.!]?$/.test(t.trim());
    const payoffStatement = /^(?:배우자|아내|남편|부인|와이프|신랑)(?:의|는|은)?\s*(?:기존\s*)?(?:대출|빚)(?:은|는|이|을|도)?\s*((?:없|(?:이미\s*)?다\s*갚|(?:전액\s*)?상환(?:했|할|하|예정)).*)$/.exec(t.trim());
    const payoffConfirmed = payoffStatement &&
      /^(?:없(?:어요|습니다|어|음|다|네요)|(?:이미\s*)?다\s*갚았(?:어요|습니다|어|음|다)|(?:전액\s*)?상환했(?:어요|습니다|어|음|다))[.!]?$/.test(payoffStatement[1]);
    if (spouseBalance && t.length <= 60 && payoffStatement && !payoffConfirmed && pairState.spouseCombinePending) {
      return { ask: { t: '현재 배우자 대출이 남아 있다면 1년 원리금을 알려 주세요. 이미 전부 상환했다면 다 갚았다고 말씀해 주세요.', why: '' }, st: null };
    }
    if (spouseBalance && t.length <= 60 && (paidOffReply || payoffConfirmed)) {
      const a = Object.assign({}, pairState, { spouseDbal: 0, spouseAnnual: 0 });
      if (a.spouseCombinePending) return finishIncome(a, true);
      return { st: { id: 'rent_to_buy', a, from: {}, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 },
        fix: '배우자 대출을 빼고 두 경우를 다시 비교할게요.' };
    }
    /* 한 발화에 두 사람 1년 원리금 — '제 대출 1년 원리금은 300만 원, 배우자 대출 1년 원리금은 600만 원'·'아내 600만이고 본인 300만'(앞뒤 순서·호칭·한글 금액·두 문장)
       → 사람마다 따로 넣어요(engine PR #337 ChatGPT 재현: 배우자 몫을 다시 묻거나 대출 한도 상담으로 빠지던 것) */
    const completedPair = last && last.sc === 'rent_to_buy' && last.a && last.a.pairDone;
    const twoPay = (() => {
      if ((!pairState && !completedPair) || t.length > 120 || !/(원리금|상환액|상환금|갚)/.test(t)) return null;
      const PR = /(배우자|아내|남편|부인|와이프|신랑)|(?:^|[\s,.])(제|내|본인|저의|저는|나는|나의)(?=\s|$|의|는|은|가)/g, marks = [];
      let x; while ((x = PR.exec(t))) marks.push({ who: x[1] ? 'sp' : 'me', i: x.index });
      if (!marks.some(m => m.who === 'sp') || !marks.some(m => m.who === 'me')) return null;
      const got = {};
      for (let k = 0; k < marks.length; k++) {
        const seg = t.slice(marks[k].i, k + 1 < marks.length ? marks[k + 1].i : t.length);
        if (!/(원리금|상환액|상환금|갚)/.test(seg) || /(연봉|소득|월급|보증금|현금|잔액|월\s*(?:원리금|상환)|매월|한\s*달)/.test(seg)) continue;
        const amountText = seg.replace(/1\s*년|일\s*년/g, '');
        /* 0원 말고도 '없어요'·'영 원'·'0만 원'도 0으로(engine PR #347 ChatGPT 재현: 앞 값이 남아 1,100만 원이 나오던 것) */
        const zero = /(?:원리금|상환액|상환금)(?:은|는|이|가|도)?\s*(?:0\s*(?:만\s*)?원|영\s*원|없)/.test(amountText) &&
          !/[1-9]/.test(amountText);
        const m = moneys(amountText);
        if (!zero && m.length !== 1) return null;
        if (got[marks[k].who] != null) return null;   // 같은 사람 두 번 — 섞지 않고 다른 길로
        got[marks[k].who] = zero ? 0 : m[0].v;
      }
      return got.me != null && got.sp != null ? got : null;
    })();
    /* 결과 뒤 '배우자 대출은 다 갚았어요'·'제 대출은 다 갚았어요' → 그 사람 1년 원리금만 0으로 다시 계산(engine PR #347: 대출 한도 상담으로 빠지던 것).
       완납이라 배우자 몫은 잔액도 0 — '원리금 없음'만으로는 잔액을 지우지 않아요(twoPay 쪽). */
    if (completedPair && !pairState && t.length <= 40) {
      const pm = t.trim().match(/^(?:(배우자|아내|남편|부인|와이프|신랑)|(제|내|본인|저의|저))(?:의|는|은)?\s*(?:기존\s*)?(?:대출|빚)(?:은|는|이|도)?\s*(?:이미\s*)?(?:다\s*갚았|전액\s*상환했|완납했)(?:어요|습니다|어)?[.!]?$/);
      if (pm) {
        const sp = !!pm[1];
        const pairDone = Object.assign({}, completedPair, sp ? { spouseAnnual: 0, spouseDbal: 0 } : { ownDebt: 0 });
        const debt = (+pairDone.ownDebt || 0) + (last.a.ownIncomeConfirmed ? 0 : (+pairDone.spouseAnnual || 0));
        const a = Object.assign({}, last.a, { pairDone, debt });
        if (!sp) {   // 본인 완납이면 이미 갚은 본인 잔액 경고도 지움(engine PR #348 ChatGPT 재현)
          delete a.dbal;
          delete a.side_dbal;
        }
        delete a.side_debt;
        return { st: { id: 'rent_to_buy', a, from: { debt: '대화' }, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 },
          fix: `${sp ? '배우자' : '본인'} 대출을 다 갚았다고 보고 ${sp ? '배우자' : '본인'} 1년 원리금을 0원으로 고쳐 다시 계산할게요.` };
      }
    }
    if (twoPay && completedPair && !pairState) {
      const pairDone = Object.assign({}, completedPair, { ownDebt: twoPay.me, spouseAnnual: twoPay.sp });
      const debt = twoPay.me + (last.a.ownIncomeConfirmed ? 0 : twoPay.sp);
      const a = Object.assign({}, last.a, { pairDone, debt });
      delete a.side_debt;
      return { st: { id: 'rent_to_buy', a, from: { debt: '대화' }, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 },
        fix: `본인 원리금은 ${won(twoPay.me)}, 배우자 원리금은 ${won(twoPay.sp)}으로 고쳐서 다시 계산할게요.` };
    }
    if (twoPay) {
      const a = Object.assign({}, pairState, { debt: twoPay.me, spouseAnnual: twoPay.sp });
      delete a.side_debt;
      if (!spouseBalance) a.spouseDbal = a.spouseDbal || 0;
      if (a.spouseCombinePending) return finishIncome(a, true);
      return { st: { id: 'rent_to_buy', a, from: { debt: '대화' }, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 },
        fix: `본인 대출 1년 원리금 ${won(twoPay.me)}, 배우자 대출 1년 원리금 ${won(twoPay.sp)}으로 따로 넣었어요 — 합산 가정엔 둘 다, 본인 기준엔 본인 몫만 들어가요.` };
    }
    /* 배우자 대출 1년 원리금 답 — '배우자 대출 원리금은 1년에 600만 원'·'연간 600만 원 갚아요'·되물은 뒤 '600만 원이요'·'0원'(engine PR #295 교차 검증: 자연스러운 답이 메뉴로 빠지거나 잔액 600만 원으로 덮어쓰던 것) */
    const annual = (() => {
      if (!spouseBalance || /^(?:제|내|본인|저의)\s/.test(t.trim())) return null;
      const tt = t.trim(), zero = /(?:^|[^\d,.])0\s*원|(?:원리금|상환|갚을\s*돈)\S*\s*(?:없|안\s*(?:갚|내))/.test(tt) && !/[1-9]/.test(tt.replace(/1\s*년/g, ''));
      if (zero && (/(원리금|상환|갚)/.test(tt) || (pairState.spouseCombinePending && /^0\s*원(?:이요|이에요|요)?[.!]?$/.test(tt)))) return 0;
      const m = moneys(tt);
      if (m.length !== 1 || tt.length > 60 || /(연봉|소득|월급|보증금|전세|현금|모은|집값|매매)/.test(tt)) return null;
      const pay = /(원리금|상환|갚)/.test(tt) && /(1년|일\s*년|연간|연\s|한\s*해|매년|해마다|1년에|년에|원리금)/.test(tt);
      const bare = pairState.spouseCombinePending && pairState.spouseAnnual == null && /^(?:(?:배우자|아내|남편|부인|와이프|신랑)(?:는|은|도)?\s*)?[\d,.\s]*(?:억|천|만|원|\s)*(?:원)?\s*(?:이요|이에요|예요|요|입니다|정도(?:요|예요)?|쯤(?:이요|요)?)?[.!]?$/.test(tt) || pairState.spouseCombinePending && pairState.spouseAnnual == null && HAN_MONEY_ONLY.test(tt.replace(/^(?:배우자|아내|남편|부인|와이프|신랑)(?:는|은|도)?\s*/, ''));   /* '육백만원'·'아내는 육백만 원이요' 한글 숫자 답 */
      return pay || bare ? m[0].v : null;
    })();
    /* 비교 중 '배우자 연봉은 5천이야'·'제 연봉은 7천으로 고칠게' → 그 사람 소득만 고쳐 두 가정을 다시 비교(전체 소득을 덮어써 비교가 사라지던 것 — PR #295 교차 검증) */
    if (pairState && t.length <= 50 && /(연봉|소득|월급)/.test(t) && !/(대출|빚|원리금|보증금|현금)/.test(t)) {
      const mm = moneys(t), sp = /(배우자|아내|남편|부인|와이프|신랑|와이프)/.test(t), me = /(^|\s)(제|저|내|나|본인)(?:의)?\s*(?:는|은)?\s*(연봉|소득)?/.test(t);
      const mon = /(월급|월\s*소득|한\s*달)/.test(t) && mm.length === 1 && mm[0].v < 3000, yv = mm.length === 1 ? (mon ? mm[0].v * 12 : mm[0].v) : 0;
      if (mm.length === 1 && yv >= 500 && sp !== me) {
        const P2 = Object.assign({}, pairState.incomePair); P2[sp ? 'spouse' : 'own'] = yv;
        const a = Object.assign({}, pairState, { incomePair: P2, income: P2.own });
        return { st: { id: 'rent_to_buy', a, from: { income: '대화' }, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 },
          fix: `${sp ? '배우자' : '본인'} 연 소득을 ${won(yv)}${mon ? `(월 ${won(mm[0].v)} × 12개월)` : ''}으로 고쳐 두 경우를 다시 비교할게요.` };
      }
    }
    if (annual != null && annual >= 0) {
      const a = Object.assign({}, pairState, { spouseAnnual: annual });
      if (a.spouseCombinePending) return finishIncome(a, true);
      return { st: { id: 'rent_to_buy', a, from: {}, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 },
        fix: `배우자 대출의 1년 원리금 ${won(annual)}을 합산 가정에 반영했어요.` };
    }
    /* 합산·본인 결과를 본 뒤 반대 기준으로 다시 보기 — 남겨 둔 두 소득으로 같은 상담을 다시 계산(본인 원리금에 배우자 원리금이 두 번 더해지지 않게 ownDebt 에서 시작) */
    if (last && last.sc === 'rent_to_buy' && last.a && !last.a.incomePair && last.a.pairDone && t.length <= 60 && !/\d/.test(t)) {
      const both = /합산|합쳐|합친|같이\s*(?:넣|계산)|둘\s*다/.test(t) && !/(안\s*(?:되|돼|된)|불가|못\s*해|어렵)/.test(t), solo = /(본인|제|저|내)\s*(?:소득|연봉)?\s*만|합산.{0,6}(안\s*(?:되|돼|된)|불가|못\s*해|어렵)/.test(t);
      if (both || solo) {
        const D = last.a.pairDone, s = Object.assign({}, last.a, { incomePair: { own: D.own, spouse: D.spouse }, debt: D.ownDebt });
        delete s.pairDone; delete s.side_debt;
        if (D.spouseDbal || D.spouseAnnual != null) { s.spouseDbal = D.spouseDbal; s.spouseAnnual = D.spouseAnnual; } else { delete s.spouseDbal; delete s.spouseAnnual; }
        if (both && D.spouseDbal && D.spouseAnnual == null) {
          return { ask: { t: '배우자 대출의 1년 원리금(원금과 이자를 합쳐 1년에 갚는 돈)을 알려 주세요. 확인한 금액으로 합산 기준을 계산할게요.', why: '' }, st: null, last: { sc: 'rent_to_buy', a: Object.assign(s, { spouseCombinePending: true }) } };
        }
        return finishIncome(s, both);
      }
    }
    if (last && last.sc === 'rent_to_buy' && last.a && last.a.incomePair && t.length <= 60 && !/\d/.test(t)) {
      const P = last.a.incomePair, both = /합산|합쳐|합친|같이\s*(?:넣|계산)|둘\s*다/.test(t) && !/(안\s*(?:되|돼|된)|불가|못\s*해|어렵)/.test(t), solo = /(본인|제|저|내)\s*(?:소득|연봉)?\s*만|합산.{0,6}(안\s*(?:되|돼|된)|불가|못\s*해|어렵)/.test(t);
      if (both || solo) {
        if (both && spouseBalance && pairState.spouseAnnual == null) {
          const a = Object.assign({}, pairState, { spouseCombinePending: true });
          return { ask: { t: '배우자 대출의 1년 원리금(원금과 이자를 합쳐 1년에 갚는 돈)을 알려 주세요. 확인한 금액으로 합산 기준을 계산할게요.', why: '' }, st: null, last: { sc: 'rent_to_buy', a } };
        }
        return finishIncome(pairState, both);
      }
    }
    if (last && last.sc === 'rent_to_buy' && last.a && t.length <= 60 && !/(한도|주담대|빌릴|빌려|dsr|ltv|취득세|양도세|청약|시세|\?|？)/i.test(t)) {
      const X = extract(t, ctx) || {}, M = X.money || {};
      const spouse = /^(?:배우자|아내|남편|부인|와이프|신랑)\s*(?:의|은|는)?\s*(?:(?:연\s*)?(?:소득|연봉)(?:은|는|이|가)?\s*)?/;
      const rest = t.trim().replace(spouse, '');
      const amount = moneys(rest);
      if (last.a.pairDone && rest !== t.trim() && M.debt != null && +M.debt >= 0 &&
          amount.length === 1 && /원리금|상환액/.test(rest) && /1\s*년|연간|한\s*해/.test(rest) && !/월별|매월|한\s*달|월\s*(?:원리금|상환액)|전세/.test(rest)) {
        const pairDone = Object.assign({}, last.a.pairDone, { spouseAnnual: +M.debt });
        const debt = pairDone.ownDebt + (last.a.ownIncomeConfirmed ? 0 : pairDone.spouseAnnual);
        const a = Object.assign({}, last.a, { pairDone, debt });
        return { st: { id: 'rent_to_buy', a, from: { debt: '대화' }, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 },
          fix: `배우자 대출의 1년 원리금을 ${won(pairDone.spouseAnnual)}으로 고쳤어요.` };
      }
      /* '배우자는 4천만 원 대출이 있어요' — 소득·집값이 아니라 배우자 기존 대출(합산 심사 때 함께 봄). 대출 한도 상담·4천만 원 집으로 빠지던 것(engine #174 PR #292 남은 실패) */
      if (rest !== t.trim() && amount.length === 1 && /(대출|빚|융자)/.test(rest) && !/전세\s*(자금)?\s*대출/.test(rest) && !/(원리금|상환|갚|이자)/.test(rest)) {
        const a = Object.assign({}, last.a, { spouseDbal: amount[0].v, spouseAnnual: null });
        return { st: { id: 'rent_to_buy', a, from: { dbal: '대화' }, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 }, fix: `배우자 대출 ${won(amount[0].v)}은 소득이 아니라 기존 대출로 넣을게요 — 부부 소득을 합산해 심사하면 이 대출의 1년 원리금도 함께 계산돼요.` };
      }
      if (last.a.ownIncomeConfirmed && !last.a.incomePair &&
          rest !== t.trim() && amount.length === 1 && amount[0].i === 0 &&
          /^(?:이야|이에요|예요|입니다|이요|요)?[.!]?$/.test(rest.slice(amount[0].s.length).trim())) {
        const a = Object.assign({}, last.a, { incomePair: { own: +last.a.income, spouse: amount[0].v } });
        return { st: { id: 'rent_to_buy', a, from: { income: '대화' }, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 } };
      }
      const ownDebt = /^(?:제|내|본인|저의)\s/.test(t.trim());
      const K = ['dep', 'jloan', 'cash', 'income', ...(ownDebt ? ['dbal', 'debt'] : [])].filter(k => M[k] != null && +M[k] >= 0);
      if (!K.length && M.dbal != null && /전세\s*(자금)?\s*대출/.test(t)) { M.jloan = M.dbal; K.push('jloan'); }
      if (K.length) {
        const a = Object.assign({}, last.a), from = {}, LB = { dep: '보증금', jloan: '전세대출 잔액', cash: '모은 돈', income: '연 소득', dbal: '본인 대출 잔액', debt: '본인 1년 원리금' };
        K.forEach(k => { a[k] = +M[k]; from[k] = '대화'; });
        /* 소득을 하나로 다시 말하면 예전 부부 소득 비교를 버리고, 둘로 다시 말하면 새 비교로(engine #289 교차 검증 — 10억 4,900만 원 '본인만'으로 잘못 보이던 것) */
        if (M.income != null) {
          a.ownIncomeConfirmed = !!X.incomePair || /^(?:제|내|본인|저의)(?:연)?(?:소득|연봉)/.test(X.raw || '');
          if (X.incomePair) { a.incomePair = X.incomePair; a.income = X.incomePair.own; }
          else delete a.incomePair;
          delete a.pairDone;
        }
        /* 합산 결과 뒤 본인 1년 원리금을 고치면 배우자 원리금은 그대로 더해 둠(두 사람 상환액 중복·누락 방지) */
        if (M.debt != null && a.pairDone && !a.ownIncomeConfirmed) {
          a.pairDone = Object.assign({}, a.pairDone, { ownDebt: +M.debt });
          a.debt = +M.debt + (+a.pairDone.spouseAnnual || 0);
        } else if (M.debt != null && a.pairDone) a.pairDone = Object.assign({}, a.pairDone, { ownDebt: +M.debt });
        return { st: { id: 'rent_to_buy', a, from, skip: ['region', 'lrate'].filter(k => a[k] == null), tries: 0 }, fix: `${K.map(k => `${LB[k]} ${won(+M[k])}`).join(' · ')}으로 고쳐서 다시 계산할게요.` };
      }
    }
    const onOrder = (last && last.sc === 'multi_order') || (pend && pend.topic === 'order');
    if (!onOrder) return null;
    const prev = last && last.sc === 'multi_order' && last.a && Array.isArray(last.a.mlist) ? last.a.mlist.filter(h => h && h.acq).map(h => Object.assign({}, h)) : [];
    const decl = Math.min(3, Math.max(2, +((last && last.a && (last.a._decl || last.a._houses)) || (pend && pend.s && pend.s.houses) || 2)));
    const nmM = /^\s*([ABCDabcd])\s*집/.exec(t), name = nmM ? nmM[1].toUpperCase() : '';
    const mk = (mlist, extra) => ({ st: { id: 'multi_order', a: Object.assign({}, (last && last.sc === 'multi_order' && last.a) || {}, { mlist, _houses: Math.max(decl, mlist.length), _decl: decl }), from: { mlist: '대화' }, skip: [], tries: 0 }, house: extra || null });
    const WHY_D = '이걸 여쭤보는 이유: 산 날·산 기간에 따라 보유·거주 공제와 중과 여부가 달라져 세금이 크게 바뀌어요';
    if (name === 'D') return { ask: { t: '집은 3채(A·B·C)까지만 파는 순서를 계산할 수 있어요. 네 채 이상이면 양도세 계산기 화면에서 모든 집을 함께 넣어 주세요 — 받은 집은 그대로 두었어요.', why: '' }, st: null };
    /* 거주 기간만 답한 말('A집은 2025년 3월부터 살고 있어요'·'산 적 없어요') → 거주를 확인 못 한 집에 붙이기 */
    const pendR = prev.filter(h => h.rmAsk), tgt = name ? prev.find(h => h.name === name) : pendR.length === 1 ? pendR[0] : null;
    const ym0 = /((?:19|20)\d{2})\s*년(?:\s*(\d{1,2})\s*월)?(?:\s*(\d{1,2})\s*일)?/.exec(t) || /\b((?:19|20)\d{2})[.\-/](\d{1,2})(?:[.\-/](\d{1,2}))?\b/.exec(t);
    const resOnly = tgt && (tgt.rmAsk || name) && /(살|거주|산\s*적|들어|입주|전입)/.test(t) && !/(사서|샀|산\s*가격|취득|매수|구입)/.test(t) && !moneys(t).length;
    if (resOnly) {
      const R = houseRes(t, tgt, today);
      if (R.bad) return { ask: { t: R.bad === 'rfuture' ? '들어가 사신 날이 오늘보다 뒤예요. 실제로 들어가 사신 연·월을 다시 알려 주시겠어요?' : '달은 1월부터 12월까지예요. 들어가 사신 연·월을 다시 알려 주시겠어요?', why: WHY_D }, st: null };
      if (R.rm == null) return null;
      Object.assign(tgt, { rm: R.rm, rs0: R.rs0 || null, rsGuess: R.rsGuess ? 1 : 0, live: R.live ? 1 : tgt.live, rmAsk: 0 });
      return mk(prev.map(h => h.name === tgt.name ? tgt : h), tgt);
    }
    /* 이름을 붙인 고치기 — 지역('B집은 강남구예요')·산 달('C집은 2018년 3월에 샀어요')만 말한 경우 그 값만 */
    if (name && tgt && !moneys(t).length) {
      const HQr0 = root.JDJ_HQ && root.JDJ_HQ.DICT ? root.JDJ_HQ.region(t, root.JDJ_HQ.DICT) : null;
      if (HQr0 && HQr0.amb.length) { const a = HQr0.amb[0], jw = (a.w.charCodeAt(a.w.length - 1) - 0xAC00) % 28 ? '은' : '는'; return { ask: { t: `‘${a.w}’${jw} ${a.cands.slice(0, 4).map(c => `${String(c.sido || '').replace(/(특별시|광역시|특별자치시|특별자치도)$/, '')} ${c.gu || c.name}`).join(', ')}에 모두 있어요. 시·도 이름과 함께 다시 적어 주세요.`, why: '이걸 여쭤보는 이유: 지역마다 조정대상지역 여부가 달라 중과 세금이 크게 바뀌어요' }, st: null }; }
      let fix = '';
      try { const sl = extract(t, ctx); if (sl.region && sl.region.code) { tgt.region = sl.region; fix = `${tgt.name}집 지역을 ${sl.region.name}(으)로 넣었어요.`; } } catch (e) {}
      if (ym0 && /(샀|산\s*때|취득|매수|구입|사서|산\s*날)/.test(t)) {
        const mo = ym0[2], dd = ym0[3];
        if (mo != null && !(+mo >= 1 && +mo <= 12)) return { ask: { t: `달은 1월부터 12월까지예요. ${tgt.name}집 산 연·월을 다시 알려 주시겠어요?`, why: WHY_D }, st: null };
        const nacq = `${ym0[1]}-${String(mo ? +mo : 1).padStart(2, '0')}-${String(dd ? +dd : 1).padStart(2, '0')}`;
        if (!okDate(nacq) || nacq > today) return { ask: { t: `${tgt.name}집 산 날을 다시 확인해 주시겠어요? 오늘보다 뒤이거나 없는 날짜예요.`, why: WHY_D }, st: null };
        Object.assign(tgt, { acq: nacq, mGuess: mo ? 0 : 1, dGuess: mo && !dd ? 1 : 0 }); fix += `${fix ? ' ' : ''}${tgt.name}집 산 때를 ${ko(nacq).replace(/ 1일$/, dd ? ' 1일' : '')}로 고쳤어요.`;
      }
      if (fix) return Object.assign(mk(prev.map(h => h.name === tgt.name ? tgt : h), tgt), { fix: fix.replace('(으)로', /[가-힣]$/.test('') ? '으로' : '로') + ' 다른 집 조건은 그대로예요.' });
    }
    /* 이름을 붙인 고치기('A집 지금 시세는 16억이에요'·'A집 산 가격은 7억이었어요') — 그 집의 그 값만 */
    if (name && tgt && !ym0) {
      const cut = t.search(/(지금|현재|시세|요즘)/), ms = moneys(t); if (!ms.length) return null;
      let fix = '';
      if (cut >= 0 && ms.some(m => m.i >= cut)) { tgt.price = ms.find(m => m.i >= cut).v; fix = `${tgt.name}집 지금 시세를 ${won(tgt.price)}으로 고쳤어요.`; } else if (/(샀|산\s*가격|취득|매수|사서|구입)/.test(t)) { tgt.acqp = ms[0].v; fix = `${tgt.name}집 산 가격을 ${won(tgt.acqp)}으로 고쳤어요.`; } else return null;
      return Object.assign(mk(prev.map(h => h.name === tgt.name ? tgt : h), tgt), { fix: fix + ' 다른 집 조건은 그대로예요.' });
    }
    if (!ym0) return null;
    const cut = t.search(/(지금|현재|시세|요즘)/); if (cut < 0) return null;
    const m1 = moneys(t.slice(0, cut).replace(ym0[0], ' ')), m2 = moneys(t.slice(cut));
    if (!m1.length || !m2.length) return null;
    const y = +ym0[1], moS = ym0[2], dS = ym0[3];
    if (moS != null && !(+moS >= 1 && +moS <= 12)) return { ask: { t: `산 달이 ‘${+moS}월’로 적혔어요. 달은 1월부터 12월까지예요 — 산 연·월을 다시 알려 주시겠어요?`, why: WHY_D }, st: null };
    const acq = moS ? `${y}-${String(+moS).padStart(2, '0')}-${String(dS ? +dS : 1).padStart(2, '0')}` : `${y}-01-01`;
    if (dS && (!okDate(acq) || +dS > new Date(Date.UTC(y, +moS, 0)).getUTCDate())) return { ask: { t: `산 날 ‘${y}년 ${+moS}월 ${+dS}일’은 없는 날짜예요. 산 날을 다시 알려 주시겠어요?`, why: WHY_D }, st: null };
    if (acq > today || (!moS && y > +today.slice(0, 4))) return { ask: { t: `산 때가 오늘(${ko(today)})보다 뒤예요. 이미 산 집의 산 연·월을 알려 주시겠어요? 앞으로 살 집이면 ‘갈아타기’나 ‘취득세’로 물어봐 주세요.`, why: WHY_D }, st: null };
    if (!name && prev.length >= 3) return { ask: { t: `집은 3채(A·B·C)까지만 파는 순서를 계산할 수 있어요. 받은 집(${prev.map(h => h.name).join('·')})은 그대로 두었어요 — 고치시려면 ‘B집 …’처럼 집 이름을 붙여 다시 적어 주세요. 네 채 이상이면 양도세 계산기 화면에서 모든 집을 함께 넣어 주세요.`, why: '' }, st: null };
    const rented = /(임대|세\s*(를\s*)?(줬|주고|준|놓)|세입자|전세\s*(놓|줬|준|주고)|월세\s*(놓|줬|준|주고))/.test(t);
    const free = 'ABC'.split('').find(c => !prev.some(h => h.name === c));
    const h = { name: name || free, acq, acqp: m1[0].v, price: m2[0].v, live: 0, rented: rented ? 1 : 0, mGuess: moS ? 0 : 1, dGuess: moS && !dS ? 1 : 0 };
    const R = houseRes(t, h, today);
    if (R.bad) return { ask: { t: R.bad === 'rfuture' ? '들어가 사신 날이 오늘보다 뒤예요. 실제로 들어가 사신 연·월을 다시 알려 주시겠어요?' : '들어가 사신 달은 1월부터 12월까지예요. 연·월을 다시 알려 주시겠어요?', why: WHY_D }, st: null };
    if (R.rs0 && R.rs0 < acq && !R.rsGuess) R.rs0 = acq;
    Object.assign(h, { live: R.live ? 1 : 0, rm: R.rm == null ? null : R.rm, rs0: R.rs0 || null, rsGuess: R.rsGuess ? 1 : 0, rmAsk: R.ask ? 1 : 0 });
    if (rented && R.live && !R.rs0) h.live = 0;
    /* 지역: 하나로 정해질 때만(같은 이름 구가 여러 시·도에 있으면 되묻기) */
    const HQr = root.JDJ_HQ && root.JDJ_HQ.DICT ? root.JDJ_HQ.region(t, root.JDJ_HQ.DICT) : null;
    if (HQr && HQr.amb.length) { const a = HQr.amb[0], jw = (a.w.charCodeAt(a.w.length - 1) - 0xAC00) % 28 ? '은' : '는'; return { ask: { t: `‘${a.w}’${jw} ${a.cands.slice(0, 4).map(c => `${String(c.sido || '').replace(/(특별시|광역시|특별자치시|특별자치도)$/, '')} ${c.gu || c.name}`).join(', ')}에 모두 있어요. 이 집은 어느 시·도인가요? 시·도 이름과 함께 다시 적어 주세요.`, why: '이걸 여쭤보는 이유: 지역마다 조정대상지역 여부가 달라 중과 세금이 크게 바뀌어요' }, st: null }; }
    try { const sl = extract(t, ctx); if (sl.region && sl.region.code) h.region = sl.region; } catch (e) {}
    const mlist = prev.filter(x => x.name !== h.name).concat([h]).sort((p, q) => p.name < q.name ? -1 : 1);
    return mk(mlist, h);
  }
  /** 답 문장 하나 읽기 → {ok(알아들음), switched(새 고민으로 바뀜)} · st 를 고침 */
  function chatAnswer(st, text, D, ctx, quickVal) {
    const t = String(text || '').trim(), flat = t.replace(/\s/g, ''), sc = D.sc.find(x => x.id === st.id);
    const GXc = st.asked && st.asked.ext ? (XB(sc) || root.JDJ_GREDEV) : null;
    const nx = st.asked ? (st.asked.nf ? { key: st.asked.key, nf: 1, ext: GXc ? 1 : 0, q: GXc ? GXc.Q[st.asked.key] : D.narrow.q[st.asked.key] } : { key: st.asked.key, q: D.q[st.asked.key] }) : null;
    /* 단추로 고른 값 */
    if (quickVal !== undefined && nx) {
      if (nx.key === 'region' && st.cityChoice) {
        const district = st.cityChoice.districts.find(g => quickVal === 'region:' + g.code);
        if (!district) return { ok: false };
        const { code, name, sido, short } = district;
        st.a.region = { code, name, sido, short };
        st.from.region = '대화';
        delete st.cityChoice;
        return { ok: true };
      }
      if (quickVal === '?') { if (nx.q.type === 'yesno3') st.a[nx.key] = '?'; else if (nx.q.def != null) st.a[nx.key] = nx.q.def; else st.skip.push(nx.key); return { ok: true }; }
      if (nx.nf) { st.nf = nx.ext ? GXc.set(st.id, st.nf, nx.key, quickVal) : narrowSet(D, st.nf, nx.key, quickVal); return { ok: true }; }
      st.a[nx.key] = nx.q.type === 'money' || nx.q.type === 'num' ? +quickVal : quickVal; st.from[nx.key] = ''; return { ok: true };
    }
    /* 새 고민으로 바뀌었는지: 지금 질문에 대한 답으로 못 읽고, 다른 고민이 뚜렷하면 */
    let sl = extract(t, ctx);
    /* 시 안의 구를 묻는 중: '남구'·'덕양구요'처럼 구 이름만 답하면 그 시의 구로 받음. 다른 시·도에도 있는 구 이름(남구·중구)을
       시·도 없이 답했는데 그 시의 구가 아니면 다른 지역으로 바꾸지 않고 다시 물음(Claude 교차 검증: 포항 '남구'가 광주 남구로 들어가던 것) */
    if (nx && nx.key === 'region' && st.cityChoice && (!sl.cityChoice || sl.cityChoice.amb || st.cityChoice.amb)) {
      const cc = st.cityChoice, bare = flat.replace(/[.!?~]+$/, '');
      /* 같은 이름 구 고르기: '부산'·'포항시'·'부산 남구요'처럼 시·도나 시 이름으로 답하면 그곳의 구 */
      const pick = cc.amb ? cc.districts.filter((g, i) => {
        const keys = [g.short, String(g.sido || '').replace(/\s/g, ''), String(g.name).indexOf(' ') > 0 ? String(g.name).split(' ')[0] : '', String(g.name).indexOf(' ') > 0 ? String(g.name).split(' ')[0].replace(/시$/, '') : ''].filter(k => k && k.length >= 2);
        return keys.some(k => bare.indexOf(k) === 0);
      }) : [];
      const district = pick.length === 1 ? pick[0] : cc.amb ? null : cc.districts.find(g => {
        const label = g.name.slice(cc.name.length).trim();
        return [label, label.length > 2 ? label.slice(0, -1) : ''].filter(Boolean).some(name =>
          [name, name + '요', name + '이요', name + '입니다', name + '이에요', name + '예요'].includes(bare));
      });
      if (district) { sl = { ...sl, region: district, sido: district.sido }; delete sl.cityChoice; }
      else if (sl.region && !cc.districts.some(g => g.code === sl.region.code) &&
        (((ctx && ctx.sgg) || []).filter(g => g.name === sl.region.name).length > 1)) {
        sl = { ...sl }; delete sl.region; delete sl.sido;
      }
    }
    let got = false;
    if (nx && SKIP_RX.test(flat)) {
      if (nx.nf) st.nf._skip = (st.nf._skip || []).concat([nx.key]);
      else if (nx.q.type === 'yesno3') st.a[nx.key] = '?'; else if (nx.q.def != null) st.a[nx.key] = nx.q.def; else st.skip.push(nx.key);
      return { ok: true };
    }
    if (sc && XB(sc)) {
      if (root.JDJ_GBUDGET.answer(sc.id, st.nf || (st.nf = root.JDJ_GBUDGET.init(sc.id, {}, D)), t, sl, nx && nx.key)) return { ok: true };
    } else if (sc && sc.ext === 'redev' && root.JDJ_GREDEV) {
      if (root.JDJ_GREDEV.answer(sc.id, st.nf || (st.nf = root.JDJ_GREDEV.init(sc.id, {}, D)), t, sl, nx && nx.key)) return { ok: true };
    } else if (sc && sc.id === 'find_home') {
      const b = narrowInit(sl, D, st.nf.sido), range = /(\d+(?:\.\d+)?)\s*(?:억)?\s*[~\-–에서]\s*(\d+(?:\.\d+)?)\s*억/.exec(t);
      if (range) { st.nf.budget = [Math.round(+range[1] * 10000), Math.round(+range[2] * 10000)]; got = true; }
      else if (b.budget) { st.nf.budget = b.budget; got = true; }
      else if (nx && nx.key === 'budget' && /^\d+(\.\d+)?$/.test(flat.replace(/(정도|쯤|이하|까지|억)$/, ''))) { const v = +flat.replace(/[^\d.]/g, ''); if (v > 0 && v <= 100) { st.nf.budget = [0, Math.round(v * 10000)]; got = true; } }
      if (b.gus && b.gname) { st.nf.gus = b.gus; st.nf.gname = b.gname; if (b.sido) st.nf.sido = b.sido; got = true; }
      if (b.age) { st.nf.age = b.age; got = true; } if (b.station) { st.nf.station = b.station; got = true; }
      if (b.area) { st.nf.area = b.area; got = true; }
      if (/(구축|오래돼도|상관없)/.test(flat) && nx && nx.key === 'age') { st.nf.age = 0; got = true; }
      if (/(대출)/.test(flat)) { st.nf.loan = YES_RX.test(flat) || /(받아야|필요|받을)/.test(flat) ? 'y' : 'n'; got = true; }
      if (got) return { ok: true };
    } else if (sc) {
      if (sl.cityChoice) {
        const next = classify(t, D, ctx).top;
        if (next && next.score >= 5 && next.id !== sc.id) return { ok: false, switched: next.id };
      }
      const sig = o => JSON.stringify(Object.keys(o).filter(k => k[0] !== '_').sort().map(k => [k, o[k]]));
      /* 금액을 묻는 중에 '7천'·'5천만 원 정도'처럼 금액만 답하면 그 칸의 답 — 다른 칸(현금 등)에 넣지 않아요
         (engine #174 확인 중 발견: 연 소득 질문에 '7천' → 현금 8억까지 7천만 원으로 덮어쓰던 것) */
      const bare = nx && nx.q && nx.q.type === 'money' && (BARE_MONEY_RX.test(flat) || HAN_MONEY_ONLY.test(flat));   // 한글 숫자만 답한 것('칠억이요')도 금액만 말한 답
      const before = sig(st.a), ap = apply(sc, bare ? Object.assign({}, sl, { money: {} }) : sl, st.a); st.a = ap.a; Object.assign(st.from, Object.keys(ap.from).reduce((o, k) => (o[k] = '대화', o), {}));
      if (nx) {
        const k = nx.key, q = nx.q;
        if (st.a[k] == null || st.a[k] === '') {
          /* 묻던 칸에는 '이름표 없는' 금액만 — '현금 3억이고 신용대출 5천'에 연 소득을 묻던 중이면 3억(현금)·5천(대출 잔액)은 소득이 아니에요
             (engine #174 B9 확인 중 발견: 연 소득 3억으로 들어가 한도가 부풀던 것). 이름표 = 앞말로 정해진 역할(현금·소득·보증금·대출 잔액·남겨 둘 돈 …) */
          if (q.type === 'money') { const ms = moneys(t + (/^\s*\d+(\.\d+)?\s*$/.test(t) ? '' : '')), lab = (sl.moneys || []).map(x => x.role),
              DEBT_K = ['gdebt', 'senior'], okRole = r => r === k || r === 'price' || ((r === 'dbal' || r === 'nloan') && DEBT_K.indexOf(k) >= 0) || (r === 'cash' && ms.length === 1 && !/(현금|가진|모은|예산|자금|저축|예금)/.test(flat)),
              used = Object.keys(ap.from).map(x => +ap.a[x]), pick = ms.find((m, i) => okRole(lab[i]) && used.indexOf(m.v) < 0);   // 이번 문장에서 이미 다른 칸(집값·현금)에 들어간 금액은 빼요
            if (pick) st.a[k] = pick.v; else if (/^\d+(\.\d+)?$/.test(flat.replace(/(정도|쯤|원|만원)$/, ''))) { const v = +flat.replace(/[^\d.]/g, ''); st.a[k] = PRICE_K.indexOf(k) >= 0 && v <= 100 ? Math.round(v * 10000) : v; } }
          else if (q.type === 'num') { const m = /(\d+(\.\d+)?)/.exec(t); if (m) st.a[k] = +m[1]; else if (/(없|0)/.test(flat)) st.a[k] = 0; }
          else if (q.type === 'date' && k === 'rs' && rsYears(t)) { const ry = rsYears(t); st.a.rs = 'past'; st.a.rsm = ry.y * 12; st.a.rsLive = !ry.left; }
          else if (q.type === 'date' && k === 'rs' && rsWord(flat)) st.a[k] = rsWord(flat);
          else if (q.type === 'date') { if (sl.date) st.a[k] = sl.date; else if (sl.endMonth && k === 'end') { st.a.endMonth = sl.endMonth; } else { const ym = /(20\d\d)\s*[.년\-/]\s*(\d{1,2})/.exec(t); if (ym) st.a[k] = `${ym[1]}-${String(ym[2]).padStart(2, '0')}-01`; } }
          else if (q.type === 'yesno' || q.type === 'yesno3') { if (YES_RX.test(flat)) st.a[k] = 'y'; else if (NO_RX.test(flat)) st.a[k] = 'n'; }
          else if (q.type === 'choice') {
            const hit = q.opts.find(o => flat.indexOf(String(o[1]).replace(/\s|\(.*\)/g, '')) >= 0) || q.opts.find(o => String(o[1]).split(/[\s(),·]/).filter(w => w.length >= 2).some(w => flat.indexOf(w) >= 0)) || q.opts.find(o => /^\d+$/.test(o[0]) && new RegExp('^' + o[0] + '(명|채|개)?').test(flat));
            if (hit) st.a[k] = hit[0];
          }
          else if (q.type === 'region' || q.type === 'sido') { if (q.type === 'sido' && sl.sido) st.a[k] = sl.sido; else if (sl.region) st.a[k] = sl.region; }
        }
      }
      /* 묻는 중에 '현금 3억이고 기존 신용대출이 5천만 원 있어'처럼 형편만 알려 주면(질문 없음) 이 고민이 묻지 않는 값이어도 받아 두고(side_) 같은 질문을 이어 가요 —
         '대출' 낱말 때문에 다른 고민(대출 한도)으로 넘어가 '3억 원 집이면'을 보여 주던 것(engine #174 PR #245 확인 중 발견) */
      const SIDE = ['cash', 'dbal', 'debt', 'keep', 'income', 'jloan'], sm = sl.moneys || [];
      if (nx && sm.length && sm.every(x => SIDE.indexOf(x.role) >= 0) && !/(얼마|까지|될까|할까|어때|어떨|알려|궁금|가능|\?|계산|비교|추천)/.test(flat))
        sm.forEach(x => { if (st.a[x.role] == null && st.a['side_' + x.role] == null) st.a['side_' + x.role] = x.v; });
      if (setCityChoice(st, sc, sl)) return { ok: true, cityChoice: true };
      if (sig(st.a) !== before) return { ok: true };
    }
    /* '필요한 돈을 다시 알려줘'·'다시 계산해 줘' = 지금 고민을 받은 조건으로 다시 보여 달라는 말(engine #174·#242 — 새 질문으로 보고 '잠시 두고' 공통 안내로 돌아가던 것) */
    if (sc && RECAP_RX.test(flat)) return { ok: true, recap: true };
    const r = classify(t, D, ctx);
    if (r.top && r.top.score >= 5 && (!sc || r.top.id !== sc.id)) return { ok: false, switched: r.top.id };
    /* 끝났거나 묻는 질문이 없으면 같은 고민도 새로 시작 · 묻는 중이라도 같은 고민을 뚜렷하게 다시 물으면 새로 시작(대표 실사용 12/4 18:34 '잘 모르겠어요' 반복) */
    if (r.top && (st.done || !nx || r.top.score >= 5)) return { ok: false, switched: r.top.id };
    st.tries = (st.tries || 0) + 1;
    return { ok: false };
  }
  /** 알아들은 조건 한 줄(되물을 때 앞에 — 비서톡 연속 상담 채점 J03 '현금 3억으로…'에 소득만 묻고 3억을 말하지 않던 것): '현금 3억 원 · 기존 대출 있음 기준으로 볼게요.' · 없으면 '' */
  function heard(text, ctx) {
    /* 금액만 답한 말('7천')은 묻던 칸의 답 — 여기서는 어느 칸인지 몰라 '집값 7,000만 원'처럼 잘못 붙이지 않게 비워요(engine #174) */
    if (BARE_MONEY_RX.test(String(text || '').replace(/\s/g, '')) || HAN_MONEY_ONLY.test(String(text || ''))) return '';
    const sl = extract(text, ctx), KO = { cash: '현금', income: '연 소득', price: '집값', dep: '보증금', wdep: '월세 보증금', wrent: '월세', debt: '기존 대출 1년 원리금', dbal: '기존 대출', nloan: '빌릴 돈', keep: '남겨 둘 돈', jloan: '전세대출 잔액', pub: '공시가격', acqp: '산 가격', salep: '팔 가격', wrentNew: '오를 것으로 보는 월세', excl: '계산에서 뺀 돈' }, out = [];
    for (const m of sl.moneys || []) { const k = KO[m.role]; if (k && !out.some(x => x.indexOf(k + ' ') === 0)) out.push(`${k} ${won(m.v)}${m.role === 'excl' ? '(넣지 않았어요)' : m.role === 'wrentNew' ? '(확정 아님)' : ''}`); }   // '월세 보증금 …'이 있어도 '월세 …'는 따로(앞 글자만 같으면 빠지던 것)
    if (sl.money && sl.money.wrent && !out.some(x => /^(지금 )?월세 \d/.test(x))) { const i = out.findIndex(x => x.indexOf('오를 것으로') === 0); out.splice(i >= 0 ? i : out.length, 0, `${sl.money.wrentNew ? '지금 ' : ''}월세 ${won(sl.money.wrent)}`); }
    if (sl.money && sl.money.keep && sl.money.cash > sl.money.keep) { const i = out.findIndex(x => x.indexOf('현금 ') === 0); if (i >= 0) { out[i] = `쓸 돈 ${won(sl.money.cash - sl.money.keep)}(현금 ${won(sl.money.cash)} 중 ${won(sl.money.keep)}은 남겨 둠)`; const j = out.findIndex(x => x.indexOf('남겨 둘 돈') === 0); if (j >= 0) out.splice(j, 1); } }
    const f = String(text || '').replace(/\s/g, '');
    if (/(기존대출|대출(이|도)?있|빚(이|도)?있|대출받은게|대출남)/.test(f) && !out.some(x => /대출/.test(x))) out.push('기존 대출 있음');
    if (/무주택|집없/.test(f)) out.push('무주택');
    if (sl.region && sl.region.name) out.push(sl.region.name);
    return out.length ? `${out.slice(0, 4).join(' · ')} 기준으로 볼게요.` : '';
  }
  /** 못 알아들었을 때 되짚기: 문장에서 알아들은 것(단지 이름·금액·날짜·지역·집 수)을 말하고, 가장 가까운 고민 2~3개를 단추로.
      opt {names:[단지 이름], n: 앞서 못 알아들은 횟수(같은 문장 되풀이 안 함)} → {t, quick:[['@id', 제목]], heard:[…]} */
  function missHelp(text, D, ctx, opt) {
    opt = opt || {};
    const sl = extract(text, ctx), heard = [];
    (opt.names || []).forEach(n => heard.push(`‘${n}’`));
    (sl.moneys || []).slice(0, 2).forEach(m => heard.push(won(m.v)));
    if (sl.date) heard.push(ko(sl.date)); else if (sl.endMonth) heard.push(`${sl.endMonth.slice(0, 4)}년 ${+sl.endMonth.slice(5, 7)}월`);
    if (sl.region) heard.push(sl.region.name);
    if (sl.houses) heard.push(`집 ${sl.houses}채`);
    const r = classify(text, D, ctx), seen = {}, near = [];
    (r.scores || []).forEach(x => { if (!seen[x.id] && near.length < 3) { seen[x.id] = 1; near.push(x.id); } });
    /* 알아들은 것으로 가까운 고민 보태기: 단지 둘 → 갈아타기, 금액+날짜 → 언제 팔까, 단지 하나 → 신고가·급매 */
    const hint = [];
    if ((opt.names || []).length >= 2) hint.push('switch_order');
    if ((sl.moneys || []).length && (sl.date || sl.endMonth)) hint.push('sell_when');
    if ((opt.names || []).length === 1) hint.push('high_bargain');
    if ((sl.moneys || []).length && !hint.length) hint.push('budget');
    hint.concat(D.sc.filter(x => x.pri).map(x => x.id)).forEach(id => { if (!seen[id] && near.length < 3 && D.sc.some(x => x.id === id)) { seen[id] = 1; near.push(id); } });
    const quick = near.slice(0, 3).map(id => ['@' + id, D.sc.find(x => x.id === id).t]);
    const ALT = ['어떤 걸 계산해 드릴지 아래에서 가장 가까운 것을 골라 주세요.', '아래 중 하나를 누르시면 바로 이어서 계산해 드릴게요.', '조금 더 짧게, 예를 들어 ‘은마 팔고 잠실 엘스 살까’처럼 말씀해 주셔도 돼요.'];
    const n = Math.max(0, +opt.n || 0), tail = ALT[n % ALT.length];
    /* 단지 이름처럼 적었는데 실거래 자료에 없을 때(예: 'zzzz없는단지') '이 고민은 계산하지 못해요' 대신 이름을 못 찾았다고 먼저 알려 줌 — 첫 화면 찾기 칸이 길잡이로 합쳐진 뒤(#49) 빠졌던 안내 */
    const nm = String(text || '').trim(), nameLike = !heard.length && !(r.scores || []).length && nm.length >= 2 && nm.length <= 25 && nm.split(/\s+/).length <= 2 &&
      /(단지|아파트|맨션|빌라|타운|마을|주공|시티|파크|캐슬|자이|래미안|푸르지오|아이파크|힐스테이트|e편한세상|더샵|센트럴|팰리스|하이츠|타워|\d+차)$/i.test(nm);
    const t = nameLike ? `‘${nm}’ — 이 이름의 단지를 실거래 자료에서 찾지 못했어요. 단지 이름은 실거래 신고 이름처럼 넣어 보세요(예: 헬리오시티, 목동신시가지7). 다른 고민이었다면 ${tail}`
      : heard.length ? `${heard.join(' · ')}까지는 알아들었어요. ${tail}` : (n ? '제가 아직 정확히 못 알아들었어요. ' : '이 고민은 아직 제가 바로 계산하지 못해요. ') + tail;
    return { t, quick, heard, why: WHY + '고민마다 필요한 값과 계산이 달라서, 가장 가까운 고민을 고르시면 그 계산을 바로 이어 가요' };
  }
  /** 못 알아들었을 때 예시 */
  function chatHint(nx) {
    if (!nx) return '고민을 한 문장으로 말씀해 주세요. 예: ‘전세 만기 2월인데 재계약할까요?’';
    const q = nx.q, T = q.type || (nx.nf ? (nx.key === 'budget' ? 'money' : 'choice') : '');
    if (nx.key === 'budget' || T === 'money') return '예를 들어 ‘10억’, ‘5~7억’, ‘3억 5천’처럼 말씀해 주세요. 모르시면 ‘몰라요’라고 하셔도 돼요.';
    if (T === 'date') return '예를 들어 ‘2024년 3월 2일’이나 ‘2024.3.2’처럼 말씀해 주세요.';
    if (T === 'yesno' || T === 'yesno3') return '‘네’ 또는 ‘아니요’로 답해 주세요.';
    if (T === 'region' || nx.key === 'gu') return '예를 들어 ‘송파구’, ‘강남3구’, ‘마용성’처럼 말씀해 주세요.';
    return '아래 단추에서 골라 주시거나, 모르시면 ‘몰라요’라고 하셔도 돼요.';
  }

  /* ---------- 다음 단계 링크에 값 채우기(세금·청약 화면이 주소 # 또는 ? 로 읽음) ----------
     금액은 만 원 정수, 값은 encodeURIComponent, 세금 화면 금액은 # 뒤로만(서버·통계로 가지 않고 화면이 읽은 뒤 바로 지움). */
  const TAXSD = ['서울', '경기', '인천'];
  function taxRegion(rg, ADJ) {
    if (!rg || !rg.name) return {};
    const short = rg.short || (/^11/.test(rg.code || '') ? '서울' : /^41/.test(rg.code || '') ? '경기' : /^28/.test(rg.code || '') ? '인천' : '');
    const sd = TAXSD.indexOf(short) >= 0 ? short : '그 밖의 지역';
    let gu = rg.name;
    if (sd === '경기' && ADJ && ADJ.guList('경기').indexOf(gu) < 0) gu = '그 밖의 시·군';
    return { sd, gu: sd === '그 밖의 지역' || sd === '인천' ? '' : gu };
  }
  const mInt = v => (v != null && v !== '' && isFinite(+v) && +v >= 0) ? String(Math.round(+v)) : '';
  const kv = (k, v) => v === '' || v == null ? '' : `${k}=${encodeURIComponent(String(v))}`;
  const residM = (rs, acq, today) => rs && okDate(rs) ? String(Math.min(999, Math.max(0, Math.floor(diffD(acq && rs < acq ? acq : rs, today) / 30.4375)))) : '';
  /** href(scenarios.json next) + 답 → 값을 채운 상대 주소. kind: n.tax('cgt'|'acq'|'prop') 또는 주소로 판단(tax/#order · tax/#gift · tax/transfer/ · chungyak/) */
  function linkFill(n, a, E, scId) {
    E = E || {}; const today = E.today || todayKst(), href = String(n.href || ''), tr = taxRegion(a.region, E.ADJ);
    let h = fill(href, Object.assign({}, a, { price: a.price || a.newprice || '' }));
    const base = h.replace(/#.*$/, ''), join = (head, P) => { P = P.filter(Boolean); return P.length ? base + '#' + head + P.join(';') : h; };
    const kind = n.tax || (/^tax\/#order/.test(href) ? 'order' : /^tax\/#gift/.test(href) ? 'gift' : /^tax\/transfer\//.test(href) ? 'transfer' : /^chungyak\/(\?|$)/.test(href) ? 'cy' : '');
    if (kind === 'cgt') return join('cgt;', [kv('sd', tr.sd), kv('gu', tr.gu), okDate(a.acq) ? kv('ad', a.acq) : '', kv('ap', mInt(a.acqp)), kv('sp', mInt(a.salep)), kv('rm', a.rs === 'past' && a.rsm != null ? mInt(a.rsm) : residM(rsDate(a), a.acq, today)), 'hs=' + (['2', '3'].indexOf(String(a.hh)) >= 0 ? a.hh : '1'), a.adj === 'y' || a.adj === 'n' ? kv('ask', a.adj) : '']);
    if (kind === 'acq') return join('acq;', [kv('pr', mInt(a.price)), kv('sd', tr.sd), kv('gu', tr.gu), a.over85 === 'y' ? 'o85=1' : '', a.own === 'first' || scId === 'first_home' ? 'fh=1' : '', a.houses ? kv('n', ({ '1': 1, '2t': 2, '2': 2, '3': 3 })[a.houses]) : '']);
    if (kind === 'prop') return join('prop;', [kv('std', mInt(a.pub)), a.one === 'y' || a.one === 'n' ? kv('one', a.one) : '']);
    if (kind === 'order') {
      const L = (a.mlist || []).filter(x => x && okDate(x.acq) && x.acqp > 0 && x.price > 0).slice(0, 5);
      const hs = L.map((x, i) => { const r2 = taxRegion(x.region, E.ADJ); return kv('h' + (i + 1), [r2.sd || '', r2.gu || '', x.acq, mInt(x.acqp), mInt(x.price), mInt(x.rm) || '0', x.live ? '1' : '0', x.adj === 'y' || x.adj === 'n' ? x.adj : '', mInt(x.ex) || '0'].join('|')); });
      return join('order;', hs.concat(hs.length ? [kv('st', addM(today, 1)), 'iv=12'] : []));
    }
    if (kind === 'gift') return join('gift;', [kv('rel', a.rel), kv('gv', mInt(a.value)), kv('std', mInt(a.pub)), kv('gd', mInt(a.gdebt)), kv('pr', mInt(a.prior)), kv('sd', tr.sd), kv('gu', tr.gu), a.donorone === 'y' ? 'one=1' : '']);
    if (kind === 'transfer') { const P = [kv('mk', mInt(a.value || a.salep)), kv('std', mInt(a.pub)), kv('ap', mInt(a.acqp)), okDate(a.acq) ? kv('ad', a.acq) : '', kv('sd', tr.sd), kv('gu', tr.gu), kv('rm', a.rs === 'past' && a.rsm != null ? mInt(a.rsm) : residM(rsDate(a), a.acq, today)),
        a.rel === 'minor' ? 'mn=1' : a.rel === 'child' ? 'mn=0' : '', kv('pr', mInt(a.prior)), kv('db', mInt(a.gdebt))].filter(Boolean); return P.length && P[0].indexOf('mk=') === 0 ? base + '#' + P.join(';') : h; }
    if (kind === 'cy') {
      let sc = a.myscore != null && a.myscore !== '' ? +a.myscore : null;
      if (sc == null && E.CY && a.birth && a.accd) { try { sc = E.CY.CY.total({ own: a.homeown === 'y', birth: a.birth, married: a.married === 'y', marDate: a.marDate || '', deps: +a.deps || 0, accDate: a.accd, noAcc: false }, today).sum; } catch (e) { sc = null; } }
      const sdo = a.csido ? String(a.csido).replace(/특별시|광역시|특별자치시|특별자치도|통합특별시|도$/g, '') : '';
      const q = [sc != null ? kv('score', sc) : '', sdo ? kv('sido', sdo) : ''].filter(Boolean);
      return q.length ? base.replace(/\?.*$/, '') + '?' + q.join('&') : h;
    }
    return h;
  }

  /* ---------- 사이트 전체 기능 찾기(assets/guide/features.json) ---------- */
  /** 문장 → 맞는 기능 최대 3개 [{id, t, d, url, score}] (점수 3 이상) */
  function findFeatures(text, F, lex) {
    const N = norm(text, lex), list = [];
    for (const f of (F && F.items) || []) {
      let s = 0; const hit = [];
      for (const [w, wt] of f.kw) { const k = String(w).toLowerCase().replace(/\s/g, ''); if (k && N.hay.indexOf(k) >= 0) { s += wt; hit.push(k); } }
      for (const x of hit) for (const y of hit) if (x !== y && y.indexOf(x) >= 0) { const w = f.kw.find(z => String(z[0]).toLowerCase() === x); if (w) { s -= w[1]; break; } }
      if (s >= 3) list.push(Object.assign({ score: s }, f));
    }
    return list.sort((a, b) => b.score - a.score).slice(0, 3);
  }

  /* ---------- 고민 종류 고르기 ---------- */
  const MIN = 3;          // 이보다 낮으면 '못 알아들음'
  /** 문장 → {top, alts, slots, scores}. top = {id, score} | null, alts = 비슷한 점수의 다른 고민(최대 2) */
  const NONRES = /상가|창고|물류|공장|꼬마빌딩|빌딩|지식산업센터/, RES_ONLY = ['find_home', 'commute', 'redev_budget', 'budget_apts', 'school_move', 'first_home', 'rebuild_live'];
  function classify(text, data, ctx) {
    const N = norm(text, data.lex), list = [];
    for (const sc of data.sc) {
      let s = 0; const hit = [];
      for (const [w, wt] of sc.kw) { const k = String(w).toLowerCase().replace(/\s/g, ''); if (k && N.hay.indexOf(k) >= 0) { s += wt; hit.push(k); } }
      /* 겹치는 짧은 낱말(예: '갈아타' ⊂ '갈아타기순서')은 긴 말만 셈 */
      for (const a of hit) for (const b of hit) if (a !== b && b.indexOf(a) >= 0) { const w = sc.kw.find(x => String(x[0]).toLowerCase() === a); if (w) { s -= w[1]; break; } }
      if (s > 0) list.push({ id: sc.id, score: s, pri: sc.pri ? 1 : 0 });
    }
    /* 문장 모양 가산(engine #141 · ChatGPT 사용자 질문 v2): 낱말 하나로는 갈리지 않는 세 가지 고민
       ① 금액 + 대출 + 추천·후보·목록 = 예산형 추천 단지(대출 한도만 묻는 말은 제외)
       ② 지역 + 단지·아파트 + 찾기·검색·보기 + 조건(억·평·㎡·년) = 조건으로 단지 찾기
       ③ 이사 + 체크리스트·챙길 일·준비·전후 = 이사 준비 일정 */
    const H = N.hay, slots = extract(text, ctx), add = (id, v) => { const e = list.find(x => x.id === id); if (e) e.score += v; else list.push({ id, score: v, pri: 0 }); };
    /* ④ 전세·보증금 + 안전·들어가도 = 전세 안전(층 A 대량 시험 12/12 — '빌라 전세 3억 들어가도 안전할까요'가 고민 못 고름). '동네 치안 안전'·'투자 안전'은 아님 */
    if (/전세|보증금|전셋/.test(H) && /안전|들어가도(될|괜찮)|괜찮을까/.test(H) && !/치안|투자|수익/.test(H)) add('deposit_safe', 6);
    if (/\d+억/.test(H) && /대출|담보|주담대/.test(H) && /추천|후보|리스트|목록|괜찮은곳/.test(H) && !/한도|얼마까지|얼마나빌|dsr|ltv|빌라|재개발|오피스텔|상가/.test(H)) add('budget_apts', 8);
    if (slots.region && /단지|아파트/.test(H) && /찾|검색|보여|보고싶|리스트|목록/.test(H) && /\d+(억|평|㎡|년)/.test(H) && !/대출|담보|추천|학교|학군|출퇴근|통근|재개발|재건축|전세|월세|청약|세금|양도|취득/.test(H)) add('find_home', 6);
    if (/이사|이삿날|공과금/.test(H) && /체크리스트|챙길|챙겨|준비|전후|무엇부터|뭐부터|공과금|이삿날/.test(H) && !/전세사기|등기부|확정일자|대항력|돌려받|견적만/.test(H)) add('move_time', 6);
    /* ④ 여러 채(두·세 채·한 채씩) + 순서·먼저·어느 집 = 여러 채 정리 순서(팔고 사는 갈아타기·일시적 2주택 기한은 제외)
       ⑤ 전세 + 월세 + 비교·바꾸면·차이·부담 = 전세↔월세 비교(재계약·돌려받기·사기는 제외)
       ⑥ 계약(서) + 전·쓰기 전·사인 전 + 서류·체크·확인·주의 = 계약 전 확인(이사 준비·매매 비용은 제외) */
    if (/(여러|두|세|[2-9])(채|개|집)|한채씩|두집|다팔|모두팔|전부팔/.test(H) && /순서|먼저|어느집|어떤집/.test(H) && !/갈아타|팔고사|사고팔|매수|살집|이사|잔금|기한|기간|일시적|취득|사면|살때|구입|사려/.test(H)) add('multi_order', 8);
    if (/전세/.test(H) && /월세|월\d|월부담/.test(H) && /비교|바꾸|바꿔|차이|부담|나가는|vs|랑|과/.test(H) && !/재계약|연장|갱신|돌려받|사기|안전|대출/.test(H)) add('wolse_conv', 6);
    if (/계약/.test(H) && /전에|전|쓰기전|사인전|도장/.test(H) && /서류|체크|확인|주의|절차/.test(H) && !/이사|이삿날|복비|중개보수|비용|세금|만기|연장|갱신/.test(H)) add('contract_check', 6);
    /* ⑦ 생애 처음·첫 집 + 혜택·감면·지원·조건 = 생애최초 혜택(청약 특별공급은 제외)
       ⑧ 집 사기 + 총액·합계·부대비용·더하면 = 매수 총비용(복비만 묻는 말·팔 때는 제외)
       ⑨ 학교·학군·학원가·통학 + 아파트·단지·이사·지역 = 학교 따라 이사(청약·세금·재건축은 제외)
       ⑩ 디딤돌·버팀목·신생아·신혼 정책대출 + 자격·대상·조건 = 정책 대출(DSR·한도 계산만 묻는 말은 제외)
       ⑪ 언제·시점·적기 + 팔기·처분 = 파는 시기(팔고 사는 갈아타기는 제외)
       ⑫ 특별공급·특공 + 자격·조건 = 청약(생애최초 특공이 생애최초 세금 혜택으로 가지 않게) */
    if (/특별공급|특공/.test(H) && /자격|되나|될까|조건|대상|확인/.test(H) && !/세금|감면|대출/.test(H)) add('cy_where', 4);
    /* ⑫-2 청약 1순위 + 되나·조건 = 청약('1순위 되나요?'가 사이트 기능 '우리 구는 몇 위'로 가던 것 — 2026-12-09) */
    if (/1순위/.test(H) && /(되나|될까|돼|조건|자격|가능|요건|확인|맞|넣)/.test(H) && !/세금|대출|순위표|몇위|랭킹/.test(H)) add('cy_where', 4);
    if (/생애(최초|처음|첫)|처음으로(내)?집|첫집|첫매수|첫주택|한번도집|집가진적없|집산적없/.test(H) && /혜택|지원|감면|깎|조건|한도|자격|세금|대출|받을수/.test(H) && !/특별공급|특공|청약|가점/.test(H) && !(/취득세/.test(H) && /\d+억/.test(H))) add('first_home', 6);
    if (/(사|매수|매입|구입|살때|잔금)/.test(H) && /총(액|비용|거래비용|얼마)|합계|합쳐|합치|부대비용|더하면|다더|전부계산|등기비용/.test(H) && !/팔|매도|양도|처분|한도|dsr|월세|전세/.test(H)) add('buy_cost', ((H.match(/법무사|채권|취득세|복비|중개보수|등기/g) || []).length >= 2) ? 9 : 6);
    if (/학원가|학군|초등학교|중학교|고등학교|학교|통학|배정/.test(H) && /아파트|단지|이사|지역|동네|주거|곳/.test(H) && !/청약|세금|양도|취득|대출|재건축|재개발|분양|직선거리/.test(H)) add('school_move', 6);
    if (/디딤돌|버팀목|신생아|특례대출|특례로|정책대출|신혼(부부|가구)?(전용)?대출|보금자리/.test(H) && /대출|자격|대상|되나|될까|받을수|조건|한도|신청/.test(H) && !/dsr|ltv|스트레스/.test(H)) add('special_loan', 6);
    if (/언제|시점|시기|적기|10년채우|내년까지/.test(H) && /팔|파는|파나|매도|처분|매각/.test(H) && !/팔고사|사고팔|뭘사|살까|갈아타|이사|매수시기|살때|기한|언제까지|일시적|입주|잔금/.test(H)) add('sell_when', 6);
    if (slots.money.dep > 0 && slots.money.jloan > 0 && slots.money.cash > 0 &&
        /전세/.test(H) && /(?:매매|매수)로(?:갈아타|옮기)|집을?사려/.test(H) &&
        !/주담대한도만|대출한도만|취득세만|양도세만/.test(H)) {
      return { top: { id: 'rent_to_buy', score: MIN }, alts: [], scores: list.slice(0, 6), slots, norm: N };
    }
    list.sort((a, b) => b.score - a.score || b.pri - a.pri);
    /* 상가·창고·공장·빌딩 질문은 주거용 찾기·출퇴근·재개발 예산 고민으로 보내지 않음(engine #168 대본: 잘못 보내기가 못 알아듣기보다 나쁨) */
    if (NONRES.test(N.hay) && !/아파트|빌라|오피스텔|주택|전세|청약/.test(N.hay.replace(/(아파트)?단지내상가/g, '상가'))) for (let i = list.length - 1; i >= 0; i--) if (RES_ONLY.indexOf(list[i].id) >= 0) list.splice(i, 1);
    const top = list[0] && list[0].score >= MIN ? list[0] : null;
    const alts = top ? list.slice(1).filter(x => x.score >= MIN && x.score >= top.score - 1).slice(0, 2) : list.filter(x => x.score >= 2).slice(0, 3);
    return { top, alts, scores: list.slice(0, 6), slots, norm: N };
  }

  /* ---------- 질문 순서 ---------- */
  /** 시나리오 sc, 지금 아는 값 known → 아직 물어야 할 칸 id 목록(선택 칸·기본값이 있는 칸도 한 번은 보여 주되, 이미 아는 값은 건너뜀) */
  function pending(sc, known, data) {
    return (sc.ask || []).filter(id => known[id] === undefined || known[id] === null || known[id] === '');
  }

  /* ---------- 주소 채우기 ---------- */
  function fill(href, a) {
    return String(href || '').replace(/\{(\w+)\}/g, (m, k) => {
      const v = k === 'region' ? (a.region && a.region.code) || '' : a[k];
      return v == null ? '' : encodeURIComponent(String(v));
    }).replace(/[?&][a-z]=(?=&|$)/g, '').replace(/\?&/, '?').replace(/\?$/, '');
  }
  /** 결과 화면 '이어서 하면 좋은 것' 3개: data.after[key] 의 시나리오 → {id, t, sub} */
  function nextFor(key, data) {
    const ids = (data.after && data.after[key]) || [];
    return ids.map(id => data.sc.find(s => s.id === id)).filter(Boolean).slice(0, 3).map(s => ({ id: s.id, t: s.t, sub: s.sub || '' }));
  }

  /* ---------- 못 알아들은 문장 개인정보 가리기 ---------- */
  /** 전화번호·이메일·주민번호·주소 번지·호수·이름처럼 보이는 말을 ○ 로. 40자까지. 가린 뒤 글자가 너무 적으면 '' */
  function mask(text) {
    let t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    t = t.replace(/https?:\/\/\S+/gi, '[주소]')
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[메일]')
      .replace(/\d{6}\s*-\s*\d{7}/g, '[번호]')
      .replace(/(01[016789]|0\d{1,2})[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[전화]')
      .replace(/\d{7,}/g, '[번호]')
      .replace(/(\S+(로|길))\s*\d+(-\d+)?(번길\s*\d+)?/g, '$2 ○')
      .replace(/\d+\s*-\s*\d+\s*(번지)?/g, '○번지')
      .replace(/\d+\s*번지/g, '○번지')
      .replace(/\d+\s*동\s*\d+\s*호/g, '○동 ○호')
      .replace(/\d{3,4}\s*호/g, '○호')
      .replace(/(제\s*이름은|이름은|저는|전|성함은)\s*[가-힣]{2,4}(입니다|이에요|예요|이고|인데|라고|고)?/g, '$1 ○○')
      .replace(/[가-힣]{2,4}\s*(씨|님)(?=[이가은는을를께에도의\s]|$)/g, '○○$1')
      .replace(/[<>=+]/g, '');
    t = t.trim().slice(0, 60);
    return t.replace(/\[(주소|메일|번호|전화)\]|[\s○]/g, '').length < 2 ? '' : t;
  }

  /* ---------- 권유 금지 문구(화면·테스트 공통) ---------- */
  const BAD = /(지금\s*사세요|꼭\s*사세요|사셔야|파세요|매수하세요|매도하세요|추천\s*단지|무조건|오를\s*거예요|떨어질\s*거예요|확실히\s*올|반드시\s*올)/;

  /* ---------- 해법 계산 ---------- */
  /* 카드 모양: { head(한 줄 결론), nums:[{k, v, s(짧은 풀이)}], warn:[손해 피하는 주의점], info:[{t, ok(true 확인 · false 확인 필요), src}], note(가정),
     table:{head:[], rows:[[]]}, ref(점수·과거 성적 '참고' 줄 [{k,v,s}]), src:[출처 id], need:[아직 필요한 칸] } */
  const groupOf = (E, code) => (code && E.L) ? E.L.R.groupOf(code) : (E.L ? E.L.ANY_GROUP : 'capfree');
  const GNAME = { reg: '규제지역(서울 전역·경기 일부)', capfree: '수도권 비규제지역', local: '지방' };
  const ownName = { none: '무주택', first: '생애 첫 집', one: '1주택(팔 예정)', multi: '2주택 이상' };
  const regTxt = a => a.region && a.region.name ? `${a.region.short ? a.region.short + ' ' : ''}${a.region.name}` : '지역 상관없이(수도권 비규제 기준)';
  /** 지역 + 날짜 → 그날 조정대상지역인지(true/false/'ask'·모름) — tax/adjusted-areas.js 국토교통부 공고 이력 */
  function adjAt(E, region, date) {
    if (!E.ADJ || !region || !region.code || !date) return 'ask';
    const sd = region.short === '서울' || region.short === '경기' ? region.short : (/^11/.test(region.code) ? '서울' : /^41/.test(region.code) ? '경기' : '그 밖의 지역');
    return E.ADJ.isAdjusted(sd, region.name, date, { code: region.code });
  }
  const yn = v => v === 'y' ? true : v === 'n' ? false : null;
  const need = (a, ids) => ids.filter(k => a[k] == null || a[k] === '');

  /* 중개보수: 대출·내 집 마련·갈아타기 화면과 같은 공용 함수(assets/loan-core.js brokerSale·brokerLease — 공인중개사법 시행규칙 제20조·서울시 조례 상한 요율).
     fee = 부가세 10% 포함 최대, feeBase = 부가세 전 (만원) */
  const LOANC = E0 => (E0 && E0.L) || root.JDJ_LOAN || (typeof require === 'function' ? require('./loan-core.js') : null);
  const VAT_LINE = '부가세 10% 포함(최대) · 간이과세 사무소는 더 적을 수 있어요';
  /** kind 'sale'|'lease', 금액(만원 — 임대차는 보증금), 월세(만원) → {amt 거래금액, rate(0~1), cap, fee(부가세 포함), feeBase(부가세 전)} */
  function brokerFee(kind, amt, rent, E0) {
    const L0 = LOANC(E0);
    if (kind === 'sale') { const b = L0.brokerSale(+amt || 0); return { amt: +amt || 0, rate: b.br / 100, cap: b.cap, fee: Math.round(b.broker * 10) / 10, feeBase: Math.round(b.brokerBase * 10) / 10 }; }
    const b = L0.brokerLease(+amt || 0, +rent || 0); return { amt: b.base, rate: b.rate, cap: b.cap, fee: b.fee, feeBase: b.feeBase };
  }
  /** 월세 거래금액: 보증금 + 월세 × 100, 그 값이 5천만 원 미만이면 보증금 + 월세 × 70 (공인중개사법 시행규칙 제20조 제5항) — brokerLease 와 같은 값 */
  const wolseAmt = (dep, w) => brokerFee('lease', dep, w).amt;
  /* 소액임차인 최우선변제(주택임대차보호법 시행령 제10조·제11조, 2023.2.21 시행): [보증금 기준(이하), 우선변제 금액] */
  const SMALL = { seoul: [16500, 5500, '서울'], over: [14500, 4800, '수도권 과밀억제권역(서울 밖)·세종·용인·화성·김포'], metro: [8500, 2800, '광역시·안산·광주·파주·이천·평택'], etc: [7500, 2500, '그 밖의 지역'] };

  /** 세금 엔진 설명 문장(~습니다)을 화면 말투(~요)로 */
  const YO = [['받습니다', '받아요'], ['없습니다', '없어요'], ['있습니다', '있어요'], ['않습니다', '않아요'], ['했습니다', '했어요'], ['였습니다', '였어요'], ['적습니다', '적어요'], ['뺐습니다', '뺐어요'], ['됐습니다', '됐어요'], ['같습니다', '같아요'], ['입니다', '이에요']];
  const yo = t => YO.reduce((x, [a, b]) => x.split(a).join(b), String(t || ''));
  const S = {};
  /* ① 언제 팔고 무엇을 살까 */
  S.sellWhen = (a, E) => {
    const miss = need(a, ['acq', 'acqp', 'salep']); if (miss.length) return { need: miss };
    const T = E.T, today = E.today, adj = a.adj === 'y' ? true : a.adj === 'n' ? false : adjAt(E, a.region, a.acq) === true;
    /* 주택 수(hh)·실제로 산 기간(rs): 대화가 되물어 채워요(scenarios.json must). 모르면 조건별로 나눠 보여 줘요 */
    const hhKnown = ['1', '2', '3'].indexOf(String(a.hh)) >= 0, houses = hhKnown ? +a.hh : 1;
    const past = a.rs === 'past' && a.rsm != null && isFinite(+a.rsm);   // 'N년 살았어요'(전입일 없이 산 햇수만)
    const rs0 = rsDate(a), rsKnown = a.rs === 'none' || !!rs0 || past;
    const mkH = (hs, rsd) => { const rsM = rsd === 'past' ? +a.rsm : rsd ? Math.max(0, Math.floor(diffD(rsd < a.acq ? a.acq : rsd, today) / 30.4375)) : 0;
      return { acqDate: a.acq, acqPrice: a.acqp * 1e4, price: a.salep * 1e4, expenses: expOf(a), residMonths: rsM, living: rsd === 'past' ? !!a.rsLive : !!rsd, houses: hs, acqAdj: adj, adjAt: d => adjAt(E, a.region, d) === true }; };
    const h = mkH(houses, past ? 'past' : rs0);
    /* 세법 개편(2028년 장기거주 소득공제·한도) 점검: 지금 법·바뀐 법 두 결과를 같이 계산 — '늦게 팔면 준다'가 틀리지 않게(엔진 #166) */
    const LA = T.lawAdvice ? T.lawAdvice(h, { today, months: 60 }, wonW) : null;
    const tl = LA ? LA.main : T.timeline(h, { today, months: 60 }), now = tl.now, best = tl.best;
    const hold2 = addY(a.acq, 2), live2 = adj && rs0 ? addY(rs0 < a.acq ? a.acq : rs0, 2) : null;
    /* 조건을 모를 때: 결과를 크게 바꾸는 갈래 2~3개를 같은 엔진으로 계산 */
    const alt = [];
    const one = (lab, hs, rsd) => { const r = T.calcCGT(Object.assign(mkH(hs, rsd), { saleDate: today, salePrice: a.salep * 1e4, acqPrice: a.acqp * 1e4, acqDate: a.acq, saleAdj: adjAt(E, a.region, today) === true }));
      alt.push({ k: lab, v: wonW(r.total), s: r.exempt === 'full' ? '비과세' : r.heavy ? `다주택 중과 +${Math.round(r.heavy * 100)}%p · 장기보유특별공제 없음` : `장기보유특별공제 ${Math.round((r.ltdRate || 0) * 100)}%${r.ltdTable === 2 ? '(보유+거주)' : r.ltdTable === 1 ? '(보유만)' : ''}${r.exempt === 'partial' ? ' · 12억 원 넘는 부분만 과세' : ''}`, t: r.total }); };
    if (!hhKnown || (houses === 1 && !rsKnown)) {
      if (houses === 1 || !hhKnown) {
        if (!rsKnown) { one('1주택 · 산 날부터 쭉 살았다면', 1, a.acq); one('1주택 · 안 살았다면', 1, null); }
        else one('1주택이라면', 1, past ? 'past' : rs0);
      }
      if (!hhKnown) one('2주택이라면', 2, past ? 'past' : rs0);
    }
    const nums = [
      { k: '오늘 팔 때 세금', v: wonW(now.total), s: `양도세 + 지방소득세 · 차익 ${wonW(now.r.gain)}${now.r.exempt === 'full' ? ' · 비과세' : now.r.exempt === 'partial' ? ' · 12억 원 넘는 부분만 과세' : ''}` },
      { k: '세금이 가장 적은 날(5년 안)', v: best.date === today ? '오늘' : ko(best.date), s: `${wonW(best.total)}${best.total < now.total ? ` · 오늘보다 ${wonW(now.total - best.total)} 적어요` : ''}` },
      { k: '보유 2년 차는 날', v: ko(hold2), s: today >= hold2 ? '이미 채웠어요' : `${diffD(today, hold2)}일 남았어요` }
    ];
    if (adj && past) nums.push({ k: '실제로 산 기간', v: `${Math.floor(a.rsm / 12)}년${a.rsLive ? '(지금도 사는 중)' : ''}`, s: a.rsm >= 24 ? '거주 2년 요건을 채웠어요' : '살 때 조정대상지역이면 2년 이상 살아야 비과세예요' });
    else if (adj) nums.push({ k: '거주 2년 차는 날', v: live2 ? ko(live2) : '전입일 필요', s: live2 ? (today >= live2 ? '이미 채웠어요' : `${diffD(today, live2)}일 남았어요`) : '살 때 조정대상지역이면 2년 이상 살아야 비과세예요' });
    const ev = (tl.events || []).filter(e => e.date > today).slice(0, 4);
    const table = ev.length ? { head: ['날짜', '바뀌는 것', '그날부터 세금'], rows: ev.map(e => [ko(e.date), e.label, wonW(e.after)]) } : null;
    const ref = [];
    if (a.facts && a.facts.fv != null) ref.push({ k: '미래가치 점수(2년 보유 기준)', v: `${a.facts.fv}점`, s: `${a.facts.fvBase || '같은 시·도 아파트'} 중 순위 점수예요. 가격 예측이 아니라 평균보다 더 오를 가능성 순위예요` });
    if (a.facts && a.facts.track) ref.push({ k: '이 점수의 과거 성적', v: `${a.facts.track.n}번 중 ${a.facts.track.hit}번 맞음`, s: '같은 방법을 과거에 그대로 써 봤을 때 점수 상위 단지가 같은 구 평균보다 더 오른 경우예요' });
    if (a.facts && a.facts.price) ref.push({ k: '최근 실거래 시세', v: won(a.facts.price), s: `${a.facts.at ? a.facts.at.slice(0, 4) + '년 ' + (+a.facts.at.slice(4, 6)) + '월' : ''} 국토교통부 실거래 기준` });
    if (alt.length >= 2) {
      const lo = Math.min.apply(null, alt.map(x => x.t)), hi = Math.max.apply(null, alt.map(x => x.t));
      return {
        head: `조건에 따라 오늘 팔 때 세금이 ${wonW(lo)} ~ ${wonW(hi)}로 크게 달라져요`,
        ex: `${!hhKnown ? '집이 몇 채인지' : ''}${!hhKnown && !rsKnown ? '와 ' : ''}${!rsKnown ? '실제로 산 기간' : ''}을 몰라서 조건별로 나눠 계산했어요. 알려 주시면 세금이 줄어드는 날까지 정확히 계산해 드려요`,
        nums: alt.slice(0, 3).map(x => ({ k: x.k, v: x.v, s: x.s })).concat([nums[2]]), alt, table: null, ref,
        warn: ['1세대 1주택은 12억 원까지 비과세이고, 장기보유특별공제는 보유 기간과 실제로 산 기간을 따로 따져요. 다주택이면 비과세가 없고 조정대상지역에서는 세금이 더 붙어요.',
          '2028년에 판 집부터 공제가 실제로 산 기간 중심으로 바뀌고 한도(2028년 20억 원, 2029년부터 10억 원)가 생겨요(2026년 12월 2일 국회 통과, 공포 전). 늦게 판다고 세금이 꼭 줄지는 않아요. 팔기 전에 세무 전문가와 확인해 주세요.'],
        note: `취득 ${ko(a.acq)} · 취득가 ${won(a.acqp)} · 팔 가격 ${won(a.salep)} · 살 때 조정대상지역 ${adj ? '맞음' : '아님'}${hhKnown ? ` · ${houses}주택` : ''}`,
        src: ['own1', 'cgt_law', 'cgt_easy']
      };
    }
    const lawW = [];
    /* '10년 살았어요'처럼 햇수만 들었고 그 햇수가 공제·비과세가 갈리는 경계(2·3·10년)면 개월을 되물어요(대표 기본값 12/5) */
    if (past && houses === 1 && [2, 3, 10].indexOf(Math.round(a.rsm / 12)) >= 0) lawW.push(`실제로 산 기간을 ‘${Math.round(a.rsm / 12)}년’으로 꽉 채워 계산했어요. ${Math.round(a.rsm / 12)}년에서 하루라도 모자라면 공제·비과세가 달라져요 — 전입한 날과 나온 날(지금도 사시면 전입일)을 알려 주시겠어요? ${whyBoundary(a, E)}`);
    if (LA && LA.touches) {
      const r0 = LA.rows.filter(r => r[0] > today), worst = r0.reduce((m, r) => (r[2] - r[1] > (m ? m[2] - m[1] : 0) ? r : m), null);
      nums.splice(2, 0, worst ? { k: `${ko(worst[0])}에 팔면 — 바뀐 세법`, v: wonW(worst[2]), s: `예전 법(지금 법 그대로)이면 ${wonW(worst[1])} · ${LA.statusText}${LA.pending || /공포/.test(LA.statusText) ? '' : '(공포 전)'}` }
        : { k: '세법 개편 영향', v: '5년 안에는 없음', s: '이 집은 바뀐 세법을 넣어도 세금이 같아요' });
      if (LA.upLine) lawW.push(LA.upLine + '. 팔기 전에 세무 전문가와 꼭 확인해 주세요.');
    }
    return {
      head: LA ? (LA.lead || LA.head) : best.total < now.total ? `${ko(best.date)}부터 팔면 오늘보다 세금이 ${wonW(now.total - best.total)} 줄어요` : `지금 조건이면 오늘 팔아도 5년 안 다른 날보다 세금이 늘지 않아요`,
      ex: LA && LA.lead ? LA.head + (LA.pending ? '' : '(바뀐 세법 기준)') + '.' : undefined,
      due: best.total < now.total && best.date > today ? [Object.assign({ d: best.date, t: '세금이 줄어드는 날' }, LA && LA.dueWarn ? { w: LA.dueWarn } : {})] : [],
      nums, table, ref,
      warn: lawW.concat([
        '비과세·장기보유특별공제는 하루 차이로 갈려요. 잔금일을 기준일보다 여유 있게 잡아 주세요.',
        '팔기 전에 새 집을 먼저 사면 일시적 2주택 처분 기한이 생겨요. 순서를 먼저 정해 두세요.',
        '집값은 지금 가격 그대로라고 보고 세금만 비교했어요. 언제 팔지는 세금과 함께 시세 흐름·자금 계획을 같이 보고 정해 주세요.'
      ]),
      note: `취득 ${ko(a.acq)} · 취득가 ${won(a.acqp)} · 팔 가격 ${won(a.salep)} · ${houses === 1 ? '1세대 1주택' : houses + '주택'} · 살 때 조정대상지역 ${adj ? '맞음' : '아님'}${rs0 ? ` · 전입 ${ko(rs0)}` : past ? ` · 실제로 산 기간 ${Math.floor(a.rsm / 12)}년${a.rsLive ? '' : '(지금은 안 삶)'}` : a.rs === 'none' ? ' · 실거주 안 함' : ''}`,
      src: ['own1', 'cgt_law', 'cgt_easy']
    };
  };

  /* ② 여러 채 — 매도 순서 */
  S.multiOrder = (a, E) => {
    const L = (a.mlist || []).filter(h => h && okDate(h.acq) && h.acqp > 0 && h.price > 0).slice(0, 3);
    const decl = Math.min(3, Math.max(2, +a._decl || +a._houses || 2));
    /* 말씀하신 채 수를 다 받기 전·거주 기간을 확인 못 한 집이 있으면 결과를 내지 않아요(engine #168 10:50Z — 두 채만으로 세 채 결과 확정·현재 거주=취득일부터 거주 가정 금지) */
    if (L.length < Math.max(2, decl) || L.some(h => h.rmAsk)) return { need: ['mlist'] };
    const T = E.T, today = E.today, start = addM(today, 1), NAMES = ['A', 'B', 'C'];
    /* 모르는 값은 두 경우로 모두 계산: 산 달(연도만) → 그해 1월·12월, 산 날(일 모름) → 그달 1일·말일, 지역 모름 → 조정대상지역 아님·맞음, 들어간 달 모름 → 그해 1월·12월 */
    const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(), cap = d => d > today ? today : d;
    const vars = [];
    L.forEach((h, i) => {
      const y = +h.acq.slice(0, 4), m = +h.acq.slice(5, 7);
      if (h.mGuess) vars.push({ i, k: 'acq', vals: [`${y}-01-01`, cap(`${y}-12-31`)], t: `${h.name || NAMES[i]}집 산 달(1월·12월)` });
      else if (h.dGuess) vars.push({ i, k: 'acq', vals: [`${y}-${String(m).padStart(2, '0')}-01`, cap(`${y}-${String(m).padStart(2, '0')}-${lastDay(y, m)}`)], t: `${h.name || NAMES[i]}집 산 날(그달 1일·말일)` });
      if (!h.region && h.adj == null && h.adjNow == null) vars.push({ i, k: 'adj', vals: [false, true], t: `${h.name || NAMES[i]}집 지역(조정대상지역 아님·맞음)` });
      if (h.rsGuess && h.rs0) { const ry = +h.rs0.slice(0, 4); vars.push({ i, k: 'rs', vals: [`${ry}-01-01`, cap(`${ry}-12-31`)], t: `${h.name || NAMES[i]}집 들어간 달(1월·12월)` }); }
    });
    const combos = [[]]; vars.forEach(v => { const n = combos.length; for (let c = 0; c < n; c++) { combos.push(combos[c].concat([1])); combos[c] = combos[c].concat([0]); } });
    const runOne = pick => {
      const houses = L.map((h, i) => {
        let acq = h.acq, adjF = null, rm = +h.rm || 0;
        vars.forEach((v, vi) => { if (v.i !== i) return; const val = v.vals[pick[vi]]; if (v.k === 'acq') acq = val; if (v.k === 'adj') adjF = val; if (v.k === 'rs') rm = Math.max(0, Math.floor(diffD(val < acq ? acq : val, today) / 30.4375)); });
        if (h.rs0 && !h.rsGuess && h.live) rm = Math.max(0, Math.floor(diffD(h.rs0 < acq ? acq : h.rs0, today) / 30.4375));
        const rg = h.region || null, a0 = adjF != null ? adjF : h.adj === 'y' ? true : h.adj === 'n' ? false : adjAt(E, rg, acq) === true;
        return { name: (h.name || NAMES[i]).slice(0, 12), acqDate: acq, acqPrice: h.acqp * 1e4, price: h.price * 1e4, expenses: 0, residMonths: rm, living: !!h.live, acqAdj: a0,
          adjAt: d => (adjF != null ? adjF : h.adjNow === 'y' ? true : h.adjNow === 'n' ? false : adjAt(E, rg, d) === true) };
      });
      return T.compareOrders(houses, { today, start, interval: 12, growth: 0 });
    };
    const RS = combos.slice(0, 64).map(p => ({ p, C: runOne(p) })), C = RS[0].C;
    const ord = r => r.sales.map(s => s.name).join(' → ');
    const bests = [...new Set(RS.map(x => ord(x.C.best)))], tots = RS.map(x => x.C.best.total), lo = Math.min.apply(null, tots), hi = Math.max.apply(null, tots);
    const rng = (o) => { const v = RS.map(x => (x.C.results.find(r => ord(r) === o) || {}).total).filter(x => x != null); const a = Math.min.apply(null, v), b = Math.max.apply(null, v); return a === b ? wonW(a) : `${wonW(a)} ~ ${wonW(b)}`; };
    const rows = C.results.slice(0, 6).map((r, i) => [`${i + 1}. ${ord(r)}`, rng(ord(r)), r.sales.map(s => `${s.name} ${s.r.exempt === 'full' ? '비과세' : s.r.heavy ? '중과 +' + Math.round(s.r.heavy * 100) + '%p' : '기본세율'}`).join(' · ')]);
    const pubs = L.map(h => +h.pub || 0);
    const split = bests.length > 1;
    const nums = split ? [{ k: '세금이 가장 적은 순서', v: '모르는 값에 따라 달라요', s: bests.join(' / ') }]
      : [{ k: '세금이 가장 적은 순서', v: bests[0], s: `양도세 합계 ${lo === hi ? wonW(lo) : `${wonW(lo)} ~ ${wonW(hi)}`}` },
        { k: '가장 많은 순서와 차이', v: wonW(C.worst.total - C.best.total), s: `가장 많은 순서 ${ord(C.worst)} ${wonW(C.worst.total)}${vars.length && lo !== hi ? '(첫 가정 기준)' : ''}` }];
    if (pubs.every(p => p > 0) && T.compTax) {
      const cp = T.compTax({ prices: pubs.map(p => p * 1e4), one: false });
      nums.push({ k: '올해 종부세(지금 모두 가진 경우)', v: wonW(cp.total), s: `공시가격 합계 ${won(pubs.reduce((s, x) => s + x, 0))} · 공제 9억 원 · 농어촌특별세 포함` });
    }
    /* 결과를 실제로 바꾸는 모르는 값만 말해요(한 값만 바꿔 계산해 순서·금액이 달라지는지) */
    const key0 = r => ord(r.best) + '|' + r.best.total;
    const sens = vars.filter((v, vi) => { const x = RS.find(y => y.p.every((b, bi) => b === (bi === vi ? 1 : 0))); return x && key0(x.C) !== key0(RS[0].C); });
    const same = !split && lo === hi, unk = (sens.length ? sens : vars).map(v => v.t);
    return {
      head: split ? `모르는 값(${unk.join(', ')})에 따라 세금이 가장 적은 순서가 달라져요 — 알려 주시면 하나로 정해 드려요`
        : `${bests[0]} 순서로 팔 때 양도세 합계가 가장 적어요(${lo === hi ? wonW(lo) : `${wonW(lo)} ~ ${wonW(hi)}`})`,
      nums, table: { head: ['순서', '양도세 합계', '집별'], rows }, exact: !vars.length, split,
      /* 모르는 값은 대화 카드에도 보이게(숨은 가정으로 금액이 답처럼 보이지 않게) */
      ex: vars.length ? (same ? '모르는 값(산 날·지역 등)이 있어 여러 경우로 계산했는데 결과가 같아요.' : `${unk.join(', ')}을 몰라 두 경우를 모두 계산했어요${split ? '' : ' — 순서는 같고 금액만 달라요'}. 알려 주시면 정확히 다시 계산해요.`) : undefined,
      warn: (C.reason || []).slice(1, 3).map(yo).concat(['첫 매도를 다음 달로, 그 뒤 1년 간격으로 판다고 보고 지금 시세 그대로 계산했어요. 같은 해에 두 채를 팔면 합산돼 세금이 늘 수 있어요.', '거주 기간·보유 기간은 하루 차이로 공제가 갈려요. 팔기 전에 세무 전문가와 꼭 확인해 주세요.']),
      note: `넣은 집 ${L.length}채 · 첫 매도 ${ko(start)} · 1년 간격 · ${L.map(h => `${h.name}: 거주 ${h.rm ? Math.floor(h.rm / 12) + '년 ' + (h.rm % 12) + '개월' : '없음'}${h.rsGuess ? '(들어간 달 모름)' : ''}`).join(' · ')}`,
      src: ['cgt_law', 'cgt104', 'comp']
    };
  };

  /* 집 찾기(solve 화면·즉답 공통): 넓으면 좁히는 질문은 화면이 함께 보여 줌 */
  S.findHome = (a, E) => {
    const st = a._nf || narrowInit({ sido: a.region ? a.region.sido : '', region: a.region || null, area: a.area, money: {}, raw: a._raw || '' }, E.D || {}, '');
    if (!E.units) { const pv = guPreview(E.IX, st); if (!pv.length) return { need: ['region'] };
      return { head: `${st.gname || (st.sido || '').replace(/특별시|광역시/, '')} ${st.area ? st.area + '㎡대' : '84㎡대(예시)'} 구별 예상 가격(구 실거래 중간값 기준)`, nums: pv.slice(0, 3).map(x => ({ k: x.name, v: won(x.price), s: '구 3.3㎡당 실거래 중간값 × 면적' })), ex: '단지별 시세를 불러오는 중이라 구 평균으로 먼저 보여 드려요', src: ['molit_rt'], warn: [] }; }
    const R = findHomes(E.units, E.IX, st, E.MC || root.JDJ_MINE, null, E.xy || null, E.sd || '');
    const ch = findChips(st).join(' · ');
    return { head: `${ch} 아파트 ${R.n.toLocaleString()}곳이에요`,
      nums: [{ k: '조건에 맞는 단지', v: `${R.n.toLocaleString()}곳`, s: `가격대를 빼면 ${R.all.toLocaleString()}곳` }].concat(R.n && R.lo ? [{ k: '가격 범위', v: `${won(R.lo)} ~ ${won(R.hi)}`, s: `가운데 값 ${won(R.med)} · 최근 3개월 실거래 중간값` }] : []),
      dist: R.dist, tables: R.ex.length ? [{ title: '예시 단지(지도 목록과 같은 ‘거래 많은 순’)', note: '지도(map/)와 같은 필터·같은 대표 평형·같은 순서예요. 순서는 추천이 아니에요.', head: ['단지', '구·동', '평형', '최근 시세', '준공', '역까지'],
        rows: R.ex.map(r => [{ t: r.apt, href: (E.mineUrl ? E.mineUrl(r) : '') }, `${r.gu} ${r.dong}`, r.band, r.price ? won(r.price) : '최근 거래 없음', r.by ? `${r.by}년` : '-', r.sub != null ? `${r.subs ? r.subs.split(' ')[0] + ' ' : ''}도보 ${r.sub}분` : '-']) }] : [],
      same: { t: '같은 조건으로 지도에서 보기', s: '지도 화면을 이 조건(평형·가격대·준공·역 거리)으로 채워 열어요 — 지도는 화면에 보이는 곳만 줄 세워요', href: findMapUrl(st, R, '') },
      warn: ['시세는 최근 3개월 실거래 중간값이에요. 층·향·수리 상태에 따라 실제 가격은 달라요.'], src: ['molit_rt'] };
  };
  /* ③ 청약 — 내 가점으로 어디에 */
  /* 청약: chungyak/ 화면과 같은 계산(chungyak/cy-engine.js — noticeSido·bandOf·lottery·cutOf·diag, 상태는 assets/sale-status.js)을 그대로 씀.
     예상 커트라인(lo~hi)은 데이터 갱신 때 미리 계산된 notices.json 의 cut 값이고, 여기서는 새로 추정하지 않아요. */
  const CY_BAND = ['60㎡ 이하', '60~85㎡', '85㎡ 초과'], CY_G = { hi: '가능성 높음', mid: '경합', lo: '낮음' };
  const d8k = v => { const t = String(v || ''); return /^\d{8}$/.test(t) ? `${+t.slice(4, 6)}월 ${+t.slice(6, 8)}일` : ''; };
  const ymK = v => { const t = String(v || ''); return /^\d{6}/.test(t) ? `${t.slice(0, 4)}.${t.slice(4, 6)}` : ''; };
  /** my 가점 · opt {sido, band(0·1·2), gu} → {list:[{n, o, d}], cnt, nLive, nEval, lot, pend, others:[{sido, n}], next} */
  function cyPlan(my, E, opt) {
    const C0 = E.CY, SALE = E.SALE, t = E.today.replace(/-/g, ''), rows = E.cyNotices || [];
    const live = rows.filter(n => n.k === '민영' && (SALE ? SALE.isLive(n, t) : true));
    const inSd = opt.sido ? live.filter(n => C0.noticeSido(n) === C0.sidoNorm(opt.sido)) : live;
    const list = [], best = {}, cnt = { hi: 0, mid: 0, lo: 0 }; let lot = 0, pend = 0;
    inSd.forEach(n => {
      const sd = C0.noticeSido(n), bands = {};
      (n.ty || []).filter(x => x[1]).forEach(x => { const b = C0.bandOf(x[1]); bands[b] = bands[b] || { band: b, gen: 0 }; bands[b].gen += +x[2] || 0; });
      Object.keys(bands).map(k => bands[k]).filter(o => opt.band == null || o.band === opt.band).forEach(o => {
        const lt = C0.lottery(n.f, o.band, sd); if (lt.noGajum) { lot++; return; }
        const p = C0.cutOf(n, o.band); if (!p || !p.ok) { pend++; return; }
        const d = C0.diag(my, p); list.push({ n, o, p, d, lt });
        const r = { hi: 0, mid: 1, lo: 2 }; if (best[n.no] == null || r[d.g] < r[best[n.no]]) best[n.no] = d.g;
      });
    });
    Object.keys(best).forEach(k => cnt[best[k]]++);
    const ord = { hi: 0, mid: 1, lo: 2 };
    list.sort((x, y) => ord[x.d.g] - ord[y.d.g] || x.d.need - y.d.need || String(x.n.rc && x.n.rc[0]).localeCompare(String(y.n.rc && y.n.rc[0])));
    const by = {}; live.forEach(n => { const s = C0.noticeSido(n); by[s] = (by[s] || 0) + 1; });
    const others = Object.keys(by).filter(s => !opt.sido || s !== C0.sidoNorm(opt.sido)).map(s => ({ sido: s, n: by[s] })).sort((x, y) => (C0.CAPITAL.indexOf(y.sido) >= 0) - (C0.CAPITAL.indexOf(x.sido) >= 0) || y.n - x.n).slice(0, 3);
    const nx = live.map(n => (n.rc && n.rc[0]) || (n.r1 && n.r1[0]) || '').filter(v => v >= t).sort()[0] || '';
    return { list, cnt, nLive: inSd.length, nEval: Object.keys(best).length, lot, pend, others, next: nx };
  }
  /** 최근 끝난 청약의 실제 당첨 가점(청약홈) — 같은 구 먼저, 최근 순 */
  function cyHist(my, E, opt) {
    const from = addM(E.today, -12).replace(/-/g, '').slice(0, 6);
    return (E.cyRows || []).filter(r => r[5] === 'h' && String(r[2]) >= from && +r[6] > 0 && (opt.band == null || +r[4] === opt.band))
      .sort((x, y) => ((opt.gu && y[0] === opt.gu) - (opt.gu && x[0] === opt.gu)) || String(y[2]).localeCompare(String(x[2])) || (+y[3]) - (+x[3])).slice(0, 10)
      .map(r => [String(r[1]), `${r[0]} · ${ymK(r[2])}`, `${Math.round(+r[3])}㎡`, `${+r[6]}점`, `${Math.round(+r[7] * 10) / 10}점`, my >= +r[6] ? `+${my - +r[6]}점(최저 이상)` : `${my - +r[6]}점`]);
  }
  function cyCard(my, a, E, sub) {
    const sido = a.csido || '', band = a.area ? E.CY.bandOf(a.area) : null, gu = a.region && a.region.name || '';
    const P = cyPlan(my, E, { sido, band }), sdT = sido || '전국', bT = band != null ? ` ${CY_BAND[band]}` : '';
    const tables = [];
    if (P.list.length) tables.push({ title: `${sdT}${bT} 진행·예정 민영 공고 — 내 가점 ${my}점 판정`, note: '예상 커트라인은 같은 시·도 과거 당첨 결과로 미리 계산한 범위예요(추정·참고). 단지 이름을 누르면 청약홈 공고가 열려요.',
      head: ['단지', '지역', '청약 일정', '면적대', '예상 커트라인', '판정', '근거'],
      rows: P.list.slice(0, 20).map(({ n, o, p, d }) => [{ t: n.n, href: n.u || '' }, `${n.sd ? String(n.sd).replace(/(특별시|광역시|특별자치시|특별자치도|도)$/, '') : ''} ${n.g || ''}`.trim(),
        n.rc && n.rc[0] ? `접수 ${d8k(n.rc[0])}${n.pw ? ` · 발표 ${d8k(n.pw)}` : ''}` : (n.pb ? `공고 ${d8k(n.pb)}` : ''), CY_BAND[o.band], p.lo === p.hi ? `${p.lo}점` : `${p.lo}~${p.hi}점`,
        { t: CY_G[d.g] + (d.g === 'hi' ? '' : ` (${d.need}점 부족${d.g === 'mid' ? ' — 최고치 기준' : ''})`), g: d.g }, `${p.scope} 과거 ${p.nCx}개 단지·${p.nRows}개 주택형(${ymK(p.from)}~${ymK(p.to)})`]) });
    const H = cyHist(my, E, { band, gu });
    if (H.length) tables.push({ title: `최근 청약이 끝난 단지의 실제 당첨 가점(${sdT}${bT} · 해당지역 1순위)`, note: '청약홈에 공개된 결과예요. 그때의 경쟁 결과라 앞으로의 당첨을 약속하지 않아요.', head: ['단지', '지역·공고', '면적', '최저', '평균', '내 가점과 차이'], rows: H });
    let head;
    if (P.nEval) head = `${sdT}${bT} 진행·예정 민영 공고 ${P.nEval}곳 중 내 가점 ${my}점으로 당첨 가능성 높음 ${P.cnt.hi}곳 · 경합 ${P.cnt.mid}곳 · 낮음 ${P.cnt.lo}곳이에요`;
    else if (P.nLive) head = `${sdT}${bT} 진행·예정 민영 공고 ${P.nLive}곳은 예상 커트라인을 낼 수 없어요(추첨제 물량·과거 자료 부족)`;
    else head = `지금 ${sdT}${bT}에는 진행·예정인 민영주택 공고가 없어요(청약홈 기준)`;
    const nums = [{ k: '내 청약 가점', v: `${my}점 / 84점`, s: sub || '적어 주신 점수' }];
    if (!P.nLive && P.others.length) nums.push({ k: '공고가 있는 가까운 지역', v: P.others.map(o => `${o.sido.replace(/(특별시|광역시|특별자치시|특별자치도|도)$/, '')} ${o.n}곳`).join(' · '), s: '진행·예정 민영 공고 수' });
    if (P.next && !P.nLive) nums.push({ k: '다음 청약 접수', v: d8k(P.next), s: '전국 진행·예정 공고 중 가장 가까운 날' });
    if (P.lot || P.pend) nums.push({ k: '가점 판정에서 뺀 것', v: `추첨제만 ${P.lot}개 · 자료 준비 ${P.pend}개`, s: '면적대 기준' });
    /* 보조: 지금까지의 통계 요약 */
    const rows = (E.cyRows || []).filter(r => r[5] === 'h' && String(r[2]) >= addM(E.today, -12).replace(/-/g, '').slice(0, 6) && +r[6] > 0 && (band == null || +r[4] === band));
    if (rows.length) nums.push({ k: `최근 1년 ${sdT} 당첨 결과와 비교(보조)`, v: `${rows.length.toLocaleString()}개 중 ${rows.filter(r => my >= +r[6]).length.toLocaleString()}개`, s: '내 가점이 최저 당첨 가점 이상이었던 주택형' });
    const dg = E.CY.DEPOSIT[E.CY.depGroup(sido || '서울특별시')];
    nums.push({ k: '민영 1순위 예치금(85㎡ 이하)', v: won(dg[0]), s: sido || '서울 기준' });
    /* 국토교통부령 제1635호 시행일 분기(부칙 제1조·제2조): 노부모 실거주 2026. 11. 24.~ · 가점 부양가족 기준 2027. 11. 25.~ — 기준일로 자동 */
    const ruleW = [];
    if (E.CY.oldParentRule) ruleW.push('노부모 부양 특별공급: ' + E.CY.oldParentRule(null).txt);
    if (E.CY.depRule) { const dr = E.CY.depRule(E.today); ruleW.push('가점 부양가족: ' + dr.txt + (dr.now ? ` — ${dr.now}` : '') + (dr.st === 'pre' ? '. 2027. 11. 25. 이후 공고부터 30세 이상 미혼 자녀는 3년 이상 함께 살아야 하고, 최근 3년 안에 연속 90일 넘게 해외에 머문 가족은 빠져요(30세 미만 자녀가 공고일에 국내에 있으면 인정)' : '')); }
    return { head, nums, tables, warn: ['예상 커트라인은 과거 당첨 결과로 만든 추정·참고 범위예요. 실제 당첨을 약속하지 않아요.', '가점이 모자라도 85㎡ 초과·추첨제 물량과 특별공급(신혼·생애최초·신생아 등)은 가점이 아니라 자격·추첨으로 뽑아요.'].concat(ruleW),
      note: `기준일 ${ko(E.today)} · 청약홈 공고·당첨 가점 · ${sido ? sido : '지역 미선택(전국)'}${band != null ? ' · ' + CY_BAND[band] : ''}`, src: ['cy', 'cy_rule', 'cy_1635', 'cy_1635_rsn', 'cy_1635_jo', 'admin7'] };
  }
  /* ③ 청약 — 내 가점으로 어디에 */
  S.cyWhere = (a, E) => {
    if (a.myscore != null && a.myscore !== '') return cyCard(+a.myscore, a, E, '적어 주신 점수');
    /* 생일 범위만 알 때: 범위 양 끝 가점이 같으면 그대로, 다르면 생년월일을 물어요 */
    if (!a.birth && a.birthLo && a.birthHi && E.CY) {
      const tot = b => { try { return E.CY.CY.total({ own: a.homeown === 'y', birth: b, married: a.married === 'y', marDate: a.marDate || '', deps: +a.deps || 0, accDate: a.accd, noAcc: false }, E.today).sum; } catch (e) { return null; } };
      if (a.married && a.homeown && a.deps != null && a.accd) { const lo = tot(a.birthLo), hi = tot(a.birthHi); if (lo != null && lo === hi) a = Object.assign({}, a, { birth: a.birthHi }); }
    }
    const miss = need(a, ['birth', 'married', 'homeown', 'deps', 'accd']); if (miss.length) return { need: miss };
    const CY = E.CY.CY, A = { own: a.homeown === 'y', birth: a.birth, married: a.married === 'y', marDate: a.marDate || '', deps: +a.deps || 0, accDate: a.accd, noAcc: false };
    const t = CY.total(A, E.today);
    const c = cyCard(t.sum, a, E, `무주택 ${t.h.pts}점 · 부양가족 ${t.d.pts}점 · 통장 가입 ${t.c.pts}점`);
    c.warn.push(t.h.why); return c;
  };
  /* ④ 등록 임대사업자 */
  const RT = { s4: { t: '단기민간임대', y: 4, ok: true }, l8: { t: '장기일반민간임대', y: 8, ok: true }, l10: { t: '장기일반민간임대', y: 10, ok: true }, s6: { t: '단기민간임대(6년)', y: 6, ok: false } };
  S.rentalBiz = (a, E) => {
    const miss = need(a, ['rtype', 'regd', 'rkind', 'rstate']); if (miss.length) return { need: miss };
    const r = RT[a.rtype], end = addY(a.regd, r.y), left = diffD(E.today, end), half = addD(a.regd, Math.ceil(diffD(a.regd, end) / 2));
    const nums = [
      { k: '임대의무기간', v: `${r.y}년`, s: `${r.t}${r.ok ? '' : ' — 의무기간은 렌트홈 등록 정보로 꼭 확인해 주세요(확인 필요)'}` },
      { k: '의무기간이 끝나는 날(자동말소 예정)', v: ko(end), s: left > 0 ? `${left.toLocaleString()}일 남았어요` : `${(-left).toLocaleString()}일 지났어요` },
      { k: '의무기간 절반이 지나는 날', v: ko(half), s: E.today >= half ? '지났어요 — 자진말소를 고민할 수 있는 시점이에요' : `${diffD(E.today, half)}일 남았어요` }
    ];
    const info = [
      { t: '의무기간이 끝나면 등록이 저절로 말소돼요(자동말소). 단기민간임대와 아파트 장기일반 매입임대가 해당돼요.', ok: true, src: 'rent_act6' },
      { t: '의무기간의 절반 이상 임대했고 세입자가 동의하면, 의무기간 중이라도 과태료 없이 스스로 말소(자진말소)할 수 있어요.', ok: true, src: 'rent_act6' },
      { t: '말소된 장기임대주택을 팔 때 다주택 양도세 중과를 빼 주는 규정이 있어요. 자동말소는 기한 없이, 자진말소는 말소한 날부터 1년 안에 팔아야 해요.', ok: false, src: 'cgt167_3' },
      { t: '임대주택을 가진 채 사는 집(거주주택)을 팔 때의 비과세 특례는, 말소 뒤 5년 안에 거주주택을 팔아야 이어진다는 규정이 있어요.', ok: false, src: 'cgt155' },
      { t: '말소된 뒤 돌아오는 과세기준일(6월 1일)부터는 종부세 합산배제가 끝나 다른 집과 합쳐 계산돼요. 2018년 9월 14일 이후 조정대상지역에서 산 집은 처음부터 합산배제가 안 될 수 있어요.', ok: false, src: 'comp3' }
    ];
    if (a.rkind === 'y') info.push({ t: '아파트는 2020년 8월 18일부터 새로 매입임대로 등록할 수 없어요(장기일반·단기 모두). 말소 뒤 다시 등록해 혜택을 이어 가기 어려워요.', ok: false, src: 'rent_act6' });
    const st = { keep: '의무기간을 채우는 동안 임대료 증액 5% 제한·임대차계약 신고 같은 의무를 지켜야 혜택이 유지돼요.', auto: '자동말소 뒤에는 다주택 중과 배제·거주주택 비과세 특례가 언제까지 이어지는지가 세금을 크게 바꿔요.', self: '자진말소는 말소일부터 1년 안에 팔아야 중과 배제를 받는다는 기한이 생겨요. 말소 전에 매도 계획부터 세워 보세요.' }[a.rstate];
    return {
      head: `${r.t} ${r.y}년 — 의무기간은 ${ko(end)}에 끝나요${left > 0 ? `(${left.toLocaleString()}일 남음)` : ''}`,
      nums, info,
      warn: [st, '정책이 자주 바뀌었고 등록 시기·유형·면적·가격마다 적용이 달라요. 아래 법령 내용은 일반 정보이고, 내 집에 맞는지는 꼭 세무사에게 확인받아 주세요.'],
      note: `등록(임대 개시) ${ko(a.regd)} · ${r.t} · ${a.rkind === 'y' ? '아파트' : '아파트 아님'}`,
      src: ['rent_act6', 'rent_act43', 'cgt167_3', 'cgt155', 'comp3', 'renthome'], expertMain: true
    };
  };

  /* ⑤ 증여 */
  S.giftWhen = (a, E) => {
    const miss = need(a, ['rel', 'value']); if (miss.length) return { need: miss };
    const T = E.T, v = a.value * 1e4, debt = (+a.gdebt || 0) * 1e4;
    /* 혼인·출산 증여재산공제 1억(상증법 제53조의2 — 부모·조부모 → 자녀, 혼인신고 전후 2년 또는 출산 2년 안): 문장에 결혼·혼인·출산이 있으면 넣고 밝혀요(300문항 채점 12/5) */
    const marry = (a.rel === 'child' || a.rel === 'minor') && /(결혼|혼인|출산|아기낳|아이낳)/.test(String(a._raw || '').replace(/\s/g, ''));
    const g = T.giftTax({ value: v, debt, rel: a.rel, prior: (+a.prior || 0) * 1e4, filed: true, marriage: marry });
    /* 여러 명에게 똑같이 나눠 주면 증여세는 받는 사람마다 따로(공제도 각자) — 한 명 몫으로 계산해 합침 */
    const gn = +a.gn >= 2 && a.rel !== 'spouse' ? +a.gn : 1, g1 = gn > 1 ? T.giftTax({ value: v / gn, debt: debt / gn, rel: a.rel, prior: (+a.prior || 0) * 1e4, filed: true, marriage: marry }) : null;
    const adjNow = adjAt(E, a.region, E.today) === true;
    const ga = a.pub > 0 ? T.giftAcqTax({ value: v, stdPrice: a.pub * 1e4, debt, adj: adjNow, donorOne: a.donorone === 'y', close: a.rel !== 'relative', over85: false }) : null;
    const nums = [
      { k: '예상 증여세', v: wonW(g.tax), s: `과세표준 ${wonW(g.base)} · 공제 ${wonW(g.ded)} · 기한 안 신고 3% 공제 반영` },
      { k: '증여 취득세(받는 분)', v: ga ? wonW(ga.total) : '공시가격 필요', s: ga ? `${ga.heavy ? '조정대상지역·공시가격 3억 원 이상 증여 중과 12%' : '무상취득 3.5%'} + 지방교육세${debt ? ' · 빚 부분은 유상취득 세율로 따로' : ''}` : '조정대상지역 중과(12%) 여부를 보려면 공시가격이 필요해요' },
      { k: '10년 합산 공제', v: wonW(g.ded), s: `${g.relText}${marry ? ' + 혼인·출산 공제 1억 원(혼인신고일 전후 2년 또는 출산일부터 2년 안 증여일 때)' : ''} — 10년 동안 받은 금액을 합쳐서 한 번 공제해요` }
    ];
    if (debt > 0) nums.push({ k: '부담부증여 — 넘겨받는 빚', v: wonW(debt), s: '빚 부분은 증여하는 분이 판 것으로 보아 양도세가 따로 나와요' });
    if (g1) { nums.splice(0, 1, { k: `${gn}명에게 똑같이 나눌 때 증여세 합계`, v: wonW(g1.tax * gn), s: `한 명당 ${won(a.value / gn)} 받고 증여세 ${wonW(g1.tax)} · 공제는 각자 ${wonW(g1.ded)}` }, { k: '한 명에게 모두 줄 때', v: wonW(g.tax), s: `과세표준 ${wonW(g.base)} · 기한 안 신고 3% 공제 반영` }); }
    const info = [
      { t: '아파트는 보통 공시가격이 아니라 시가(비슷한 집의 매매 사례가)로 평가해요. 증여 시점의 시세가 낮을수록 세금이 줄어요.', ok: true, src: 'gift60' },
      { t: '같은 분(부모는 두 분 합산)에게 10년 안에 받은 증여는 합쳐서 세금을 다시 계산해요.', ok: true, src: 'gift47' },
      { t: '배우자·직계존비속에게 받은 집을 10년 안에 팔면, 양도세를 증여한 분의 취득가로 계산해요(이월과세 — 2023년 이후 증여분 10년).', ok: true, src: 'cgt97_2' },
      { t: '신고는 증여일이 속한 달 말일부터 3개월 안에 해야 3% 신고세액공제를 받아요.', ok: true, src: 'gift53' }
    ];
    return {
      head: g1 ? `시가 ${won(a.value)}을 ${gn}명에게 나눠 증여하면 증여세 합계 ${wonW(g1.tax * gn)}(한 명당 ${wonW(g1.tax)})${ga ? ` + 취득세 ${wonW(ga.total)}` : ''}이에요` : `지금 시가 ${won(a.value)}로 증여하면 증여세 ${wonW(g.tax)}${ga ? ` + 취득세 ${wonW(ga.total)}` : ''}예요`,
      nums, info,
      warn: ['언제 증여할지는 세금만이 아니라 받는 분의 주택 수(청약·대출·양도세)에도 영향을 줘요.', '증여 시기·평가 방법·부담부증여 여부에 따라 세금이 크게 달라져요. 결정 전에 세무사에게 꼭 확인받아 주세요.'],
      note: `${g.relText}${gn > 1 ? ` ${gn}명(똑같이 나눔)` : ''} · 시가 ${won(a.value)}${a.pub ? ` · 공시가격 ${won(a.pub)}` : ''}${debt ? ` · 넘겨받는 빚 ${wonW(debt)}` : ''}${a.prior ? ` · 10년 안 받은 증여 ${won(a.prior)}` : ''} — 이 기기에서만 계산했어요`,
      src: ['gift53', 'gift47', 'gift60', 'cgt97_2', 'acq13_2'], expertMain: true
    };
  };

  /* 예산(공통) */
  function budgetCalc(a, E, cash) {
    const L = E.L, g = groupOf(E, a.region && a.region.code), own = a.own === 'first' ? 'first' : a.own === 'one' ? 'one' : a.own === 'multi' ? 'multi' : 'none';
    const c = L.ctx({ g, own, income: +a.income || 0, cash, debt: +a.debt || 0, rate: a.lrate > 0 ? +a.lrate : DEF_RATE() });
    const P = L.maxPrice(c), n = P ? L.need(P, c) : null;
    return { g, own, c, P, n };
  }
  /** 살 집 가격(tprice)을 말했을 때: 그 집에 필요한 현금(집값 − 규칙상 대출 + 취득세·중개보수·기타 비용)과 가진 돈 비교(engine #174·#242).
      '집값 − 현금' 차액을 빌릴 수 있는 돈으로 쓰지 않아요 — 대출은 담보 비율·소득 규칙(loan-core need)으로만 */
  /** 현금 표시: 남겨 둘 돈을 뺐으면 '쓸 돈 2억 5,000만 원(현금 3억 원 중 5,000만 원 남김)'(engine #174 B8) */
  const cashLbl = a => a.keep > 0 && a.cashAll > a.keep ? `쓸 돈 ${won(+a.cash)}(현금 ${won(+a.cashAll)} 중 ${won(+a.keep)} 남김)` : `가진 돈 ${won(+a.cash)}`;
  /** 기존 대출 잔액만 듣고 1년 원리금은 아직일 때 — 한도에 넣지 않았다는 것을 숨기지 않아요(engine #174 B9: 같은 최대 집값을 확정처럼 보여 주던 것) */
  const dbalWarn = a => a.dbal > 0 && !(+a.debt > 0) ? `기존 대출 ${won(+a.dbal)}은 아직 한도에 넣지 않았어요 — 소득 기준(DSR)은 그 대출의 1년 원리금(갚는 돈)까지 합쳐 보므로, 연 소득과 1년 원리금을 알려 주시면 줄어든 한도로 다시 계산해요.` : '';
  function tgtOf(a, E, B) {
    const P = +a.tprice; if (!(P > 0) || !B || !B.c) return null;
    const n = E.L.need(P, B.c), cash = +a.cash || 0, gap = cash - Math.ceil(n.need), BY = { LTV: '담보 비율(LTV)', DSR: '소득 기준(DSR)', CAP: '가격대별 최대 금액', DTI: '소득 기준(DTI)', BAN: '대출 금지 규칙' };
    return { P, n, gap,
      head: `${won(P)} 집이면 내 돈 ${won(Math.ceil(n.need))}이 필요해요 — ${a.keep > 0 ? '쓸 돈' : '가진 돈'} ${won(cash)}이면 ${gap >= 0 ? won(gap) + ' 남아요' : won(-gap) + ' 모자라요'}`,
      nums: [
        { k: `${won(P)} 집에 필요한 내 돈`, v: won(Math.ceil(n.need)), s: '집값 − 대출 + 취득세·중개보수·기타 비용' },
        { k: '그 집 대출(규칙상 최대)', v: won(Math.floor(n.loan.L)), s: `${BY[n.loan.by] || ''}이 한도를 정해요 · 은행 심사에서 줄 수 있어요` },
        { k: '가진 돈과 비교', v: gap >= 0 ? `${won(gap)} 남음` : `${won(-gap)} 모자람`, s: `${cashLbl(a)} 기준 · 집값 − 현금 ${won(Math.max(0, P - cash))}을 모두 빌릴 수 있다는 뜻은 아니에요` }
      ] };
  }
  /* ⑥ 매수 시기 */
  S.buyWhen = (a, E) => {
    const miss = need(a, ['region', 'cash', 'income', 'own']); if (miss.length) return { need: miss };
    const B = budgetCalc(a, E, +a.cash), g = E.IX && E.IX.sgg && E.IX.sgg[a.region.code];
    const nums = [{ k: '내 예산으로 살 수 있는 최대 집값', v: B.P ? won(B.P) : '대출이 막혀 계산 불가', s: B.P ? '가진 돈 + 대출 − 취득세·중개보수·기타 비용' : '' }];
    if (B.P) {
      nums.push({ k: '그때 대출', v: won(Math.floor(B.n.loan.L)), s: `${{ LTV: '담보 비율(LTV)', DSR: '소득 기준(DSR)', CAP: '가격대별 최대 금액', DTI: '소득 기준(DTI)' }[B.n.loan.by] || ''}이 한도를 정해요` });
      nums.push({ k: '매달 갚을 돈', v: won(Math.round(E.L.monthly(B.n.loan.L, B.c.rate, B.c.term))), s: `${B.c.term}년 · 금리 연 ${B.c.rate}%${a.lrate > 0 ? '' : '(가정)'}` });
    }
    const ref = [];
    if (g && Array.isArray(g.s) && g.s.length >= 13) {
      const s = g.s, last = s[s.length - 1], y1 = s[s.length - 13], ch = y1 > 0 ? last / y1 - 1 : null;
      const c = g.c || [], c12 = c.slice(-12).reduce((x, y) => x + y, 0), c0 = c.slice(-24, -12).reduce((x, y) => x + y, 0);
      if (ch != null) ref.push({ k: `${a.region.name} 아파트 3.3㎡당 가격 1년 변화`, v: (ch >= 0 ? '+' : '') + pct(ch, 1), s: `3.3㎡당 ${won(y1)} → ${won(last)}(실거래 중간값, ${E.IX.months ? E.IX.months[E.IX.months.length - 1].slice(0, 4) + '년 ' + (+E.IX.months[E.IX.months.length - 1].slice(4)) + '월까지' : ''})` });
      if (c0 > 0) ref.push({ k: '최근 1년 매매 거래', v: `${c12.toLocaleString()}건`, s: `그 전 1년 ${c0.toLocaleString()}건보다 ${c12 >= c0 ? '+' : ''}${pct(c12 / c0 - 1)}` });
      if (g.r && g.r.jr) ref.push({ k: '전세가율', v: `${g.r.jr}%`, s: '매매 시세 대비 전세 시세(구 전체)' });
    }
    if (E.sup && E.sup[a.region.code]) { const sp = E.sup[a.region.code]; ref.push({ k: '앞으로 1년 안 입주 예정', v: `${(+sp[0] || 0).toLocaleString()}세대`, s: `1~2년 ${(+sp[1] || 0).toLocaleString()}세대 · 2~3년 ${(+sp[2] || 0).toLocaleString()}세대(공공 입주 예정 자료)` }); }
    if (a.facts && a.facts.fv != null) ref.push({ k: `${a.facts.apt || '고른 단지'} 미래가치 점수`, v: `${a.facts.fv}점`, s: `${a.facts.fvBase || ''} 중 순위 점수${a.facts.track ? ` · 과거 성적 ${a.facts.track.n}번 중 ${a.facts.track.hit}번 맞음` : ''}` });
    if (E.tempRef) ref.unshift(E.tempRef);   // 이번 주 시장 온도(맨 앞 — 지금 분위기 질문의 첫 답)
    return {
      head: B.P ? `지금 조건이면 ${a.region && a.region.name ? regTxt(a) + '에서' : '수도권 비규제지역 기준으로'} ${won(B.P)}까지 살 수 있어요` : '지금 조건으로는 대출 한도가 나오지 않아요',
      nums, ref,
      warn: ['언제가 바닥인지는 아무도 확정할 수 없어요. 아래 숫자는 지금까지의 실거래 흐름이고, 앞으로의 가격을 약속하지 않아요.',
        '사기 전에 청약(무주택 가점)도 함께 비교해 보세요. 집을 사면 무주택 기간이 끊겨요.', '대출 규칙은 정부 발표로 자주 바뀌어요. 계약 전에 은행에서 한 번 더 확인해 주세요.'],
      note: `${ownName[B.own]} · 가진 돈 ${won(+a.cash)} · 연 소득 ${won(+a.income)} · 금리 연 ${a.lrate > 0 ? a.lrate : DEF_RATE()}%${a.lrate > 0 ? '' : '(가정)'} · ${GNAME[B.g]}`,
      src: ['molit_rt', 'fsc_dsr', 'loan']
    };
  };

  S.budget = (a, E) => {
    const miss = need(a, ['cash', 'income', 'own']); if (miss.length) return { need: miss };
    const B = budgetCalc(a, E, +a.cash);
    if (!B.P) return { head: '지금 조건으로는 대출 한도가 나오지 않아요', nums: [], warn: ['보유 주택 수·지역 규제 때문에 주택담보대출이 막힌 경우예요. 대출 한도 계산기에서 조건을 바꿔 보세요.'], src: ['loan'] };
    const n = B.n, pay = E.L.monthly(n.loan.L, B.c.rate, B.c.term), TG = tgtOf(a, E, B);
    return {
      head: TG ? TG.head : `${regTxt(a)} 기준으로 ${dbalWarn(a) ? '(기존 대출 반영 전) ' : ''}최대 ${won(B.P)}짜리 집까지 살 수 있어요`,
      nums: (TG ? TG.nums : []).concat([
        { k: '최대 집값', v: won(B.P), s: '가진 돈 + 대출 − 취득세·중개보수·기타 비용' },
        { k: '그때 대출', v: won(n.loan.L), s: `${{ LTV: '담보 비율(LTV)', DSR: '소득 기준(DSR)', CAP: '가격대별 최대 금액', DTI: '소득 기준(DTI)' }[n.loan.by] || ''}이 한도를 정해요` },
        { k: '매달 갚을 돈', v: won(Math.round(pay)), s: `${B.c.term}년 원리금 균등 · 금리 연 ${B.c.rate}%${a.lrate > 0 ? '' : '(가정)'}` },
        { k: '취득세·중개보수', v: won(Math.round(n.cost.acq - n.cost.relief + n.cost.edu + n.cost.farm + n.cost.broker)), s: `기타 비용(이사·등기·수리) ${won(B.c.etc)}은 따로 넣었어요` }
      ]),
      warn: [dbalWarn(a), '계약 전 은행 심사에서 신용·다른 대출에 따라 한도가 줄 수 있어요.'].filter(Boolean).concat(['집값을 꽉 채우면 금리가 오를 때 매달 부담이 커져요. 매달 갚을 돈을 먼저 정해 보세요.']),
      note: `${ownName[B.own]} · ${cashLbl(a)} · 연 소득 ${won(+a.income)}${a.debt ? ` · 다른 대출 원리금 ${won(+a.debt)}/년` : ''} · ${GNAME[B.g]}`,
      src: ['fsc_dsr', 'loan', 'acq11']
    };
  };

  S.loanLimit = (a, E) => {
    const miss = need(a, ['price', 'income', 'own']); if (miss.length) return { need: miss };
    const own = a.own === 'first' ? 'first' : a.own || 'none';
    const r = E.L.limit({ price: +a.price, code: a.region && a.region.code, g: a.region && a.region.code ? undefined : E.L.ANY_GROUP, own, income: +a.income, debt: +a.debt || 0, rate: a.lrate > 0 ? +a.lrate : DEF_RATE() });
    const BY = { LTV: '담보 비율(LTV)', DSR: '소득 기준(DSR)', CAP: '가격대별 최대 금액', DTI: '소득 기준(DTI)', BAN: '대출 금지 규칙' };
    const nums = [
      { k: '최대 대출', v: won(Math.floor(r.L)), s: `${BY[r.by]}이 한도를 정해요` },
      { k: '매달 갚을 돈', v: won(Math.round(r.pay)), s: `${r.term}년 · 금리 연 ${r.c.rate}%${a.lrate > 0 ? '' : '(가정)'} · DSR 계산 금리 ${r.dsrRate}%(스트레스 금리 포함)` },
      { k: '필요한 내 돈(집값 − 대출)', v: won(Math.ceil(r.cashNeed)), s: '취득세·중개보수는 따로예요' },
      { k: '세 한도 비교', v: `LTV ${won(Math.floor(r.a))} · 가격대 ${isFinite(r.b) ? won(Math.floor(r.b)) : '제한 없음'} · 소득 ${r.dsrOff ? '1억 이하라 안 따짐' : won(Math.floor(r.d))}`, s: '가장 작은 금액까지만 빌릴 수 있어요' }
    ];
    if (r.incomeMore > 0) nums.push({ k: '담보 한도까지 받으려면', v: `연 소득 ${won(r.incomeMore)} 더`, s: `연 소득 ${won(r.incomeNeed)}이 필요해요` });
    const unk = !!a.debtUnk && !(+a.debt > 0);
    if (unk) nums[0] = { k: '담보·가격대 기준 상한(LTV)', v: won(Math.floor(Math.min(r.a, r.b))), s: '기존 대출 1년 원리금을 몰라 소득 기준(DSR) 확인 전' };
    return { head: unk ? `${won(+a.price)} 집이면 담보 기준(LTV) 상한은 ${won(Math.floor(Math.min(r.a, r.b)))}이에요 — 기존 대출 1년 원리금을 몰라 소득 기준(DSR) 한도는 아직 확정 전이에요` : `${won(+a.price)} 집이면 최대 ${won(Math.floor(r.L))}까지 빌릴 수 있어요`, nums,
      warn: ['은행 자체 심사(신용·소득 증빙)에서 더 줄 수 있어요.', r.under1 ? '모든 대출이 1억 원 이하면 DSR을 따지지 않아 1억 원까지는 받을 수도 있어요(은행 심사).' : '변동금리는 금리가 오르면 매달 갚을 돈이 늘어요.'].filter(Boolean),
      note: `${ownName[own]} · ${GNAME[r.g]} · 연 소득 ${won(+a.income)}`, src: ['fsc_dsr', 'loan'] };
  };

  S.specialLoan = (a, E) => {
    const miss = need(a, ['price', 'income', 'own']); if (miss.length) return { need: miss };
    const g = groupOf(E, a.region && a.region.code);
    const list = E.L.policyLoans({ price: +a.price, g, own: a.own === 'first' ? 'first' : a.own, income: +a.income, kids: +a.kids || 0, newly: a.newly === 'y', baby: a.baby === 'y', dual: a.dual === 'y', small: a.over85 === 'y' ? false : true });
    const ok = list.filter(x => x.ok);
    return {
      head: ok.length ? `넣은 조건으로는 ${ok.map(x => x.name).join(' · ')} 자격에 맞아요 — 예상 한도 최대 ${won(Math.max(...ok.map(x => x.est)))}` : '넣은 조건으로는 맞는 정책 대출이 없어요',
      nums: list.map(x => ({ k: x.name, v: x.ok ? `조건 맞음 · 최대 ${won(x.est)}` : '조건 안 맞음', s: x.conds.map(c => (c.ok ? '✓ ' : '✗ ') + c.t).join(' · ') + (x.extra ? ' · ' + x.extra : '') })),
      warn: ['순자산·소득 증빙·주택 가격 기준일은 상품마다 달라요. 신청 전에 상품 안내에서 한 번 더 확인해 주세요.', '정책 대출도 소득 기준 심사(DTI)를 따로 해요.'],
      note: `집값 ${won(+a.price)} · 연 소득 ${won(+a.income)} · 자녀 ${a.kids || 0}명${a.newly === 'y' ? ' · 신혼' : ''}${a.baby === 'y' ? ' · 2년 안 출산' : ''}`,
      src: ['nhuf', 'hf', 'loan'] };
  };

  S.firstHome = (a, E) => {
    const miss = need(a, ['price']); if (miss.length) return { need: miss };
    const P = +a.price * 1e4, big = a.over85 === 'y';
    const f = E.T.buyerAcqTax(P, { own: 'first', large: big }), n = E.T.buyerAcqTax(P, { own: 'none', large: big });
    const g = groupOf(E, a.region && a.region.code), lf = E.L.LTV[g].first, ln = E.L.LTV[g].none;
    const save = (n.acq + n.edu + n.farm) - (f.acq - f.relief + f.edu + f.farm);
    return {
      head: save > 0 ? `생애 첫 집이면 취득세가 ${wonW(save)} 줄어요` : '이 집값은 생애최초 취득세 감면 대상이 아니에요(12억 원 초과)',
      nums: [
        { k: '생애최초 취득세(지방교육세 포함)', v: wonW(f.acq - f.relief + f.edu + f.farm), s: `감면 ${wonW(f.relief)}(한도 ${wonW(f.reliefCap)})` },
        { k: '감면 없을 때', v: wonW(n.acq + n.edu + n.farm), s: `세율 ${pct(n.rate, 2)}` },
        { k: '대출 담보 비율(LTV)', v: `생애최초 ${pct(lf)} · 일반 무주택 ${pct(ln)}`, s: GNAME[g] }
      ],
      warn: ['산 날부터 3년 안에 팔거나 임대하면 감면받은 세금을 다시 내요.', '본인·배우자 모두 집을 가진 적이 없어야 해요(분양권·입주권 포함 여부는 구청에 확인).'],
      note: `집값 ${won(+a.price)} · 전용 85㎡ ${big ? '초과' : '이하'} · ${GNAME[g]}`, src: ['first36_3', 'acq11', 'loan'] };
  };

  S.buyCost = (a, E) => {
    const miss = need(a, ['price', 'own']); if (miss.length) return { need: miss };
    const g = groupOf(E, a.region && a.region.code), own = a.own === 'first' ? 'first' : a.own || 'none';
    const c = E.L.ctx({ g, own }), d = E.L.costDetail(+a.price, c, a.over85 === 'y');
    const tax = d.acq - d.relief + d.edu + d.farm;
    return {
      head: `${won(+a.price)} 집이면 집값 말고 ${won(Math.round(tax + d.broker))}가 더 들어요 — 세금 ${won(Math.round(tax))} + 중개보수 ${won(Math.round(d.broker))}`,
      nums: [
        { k: '취득세', v: won(Math.round(d.acq - d.relief)), s: `세율 ${d.rate}%${d.relief ? ` · 생애최초 감면 ${won(Math.round(d.relief))}` : ''}` },
        { k: '지방교육세·농어촌특별세', v: won(Math.round(d.edu + d.farm)), s: '취득세와 함께 내요' },
        { k: '중개보수(상한, 부가세 포함)', v: won(Math.round(d.broker)), s: `상한 요율 ${d.br}% — 중개사와 협의해 낮출 수 있어요` }
      ],
      warn: ['취득세는 잔금일부터 60일 안에 내야 가산세가 없어요.', '등기 비용(법무사 보수·채권 할인)과 이사·수리 비용은 따로 챙겨 두세요.'],
      note: `${ownName[own]} · ${GNAME[g]} · 전용 85㎡ ${a.over85 === 'y' ? '초과' : '이하'}`, src: ['acq11', 'broker20', 'brokerSeoul'] };
  };

  S.acqTax = (a, E) => {
    /* 생애최초(본인·배우자 집 가진 적 없음)라고 하면 감면(12억 이하 200만 원 한도)까지 — 300문항 채점 12/5: '생애최초 3억 빌라'를 감면 없이 계산했음 */
    const first = a.own === 'first' || a.firstBuy === 'y' || /(생애최초|생애첫|생애처음|처음사는집|첫집)/.test(String(a._raw || '').replace(/\s/g, ''));
    if (first && (a.houses == null || a.houses === '')) a = Object.assign({}, a, { houses: '1' });
    /* 생애최초 빌라(아파트 아닌 공동주택): 전용 60㎡ 이하·6억(수도권 밖 3억) 이하면 감면 한도 300만 원 — 면적을 모르면 물어요(대표 기본값 12/5) */
    const villa = first && (a.villa === 'y' || /(빌라|다세대|연립|도시형)/.test(String(a._raw || '').replace(/\s/g, '')));
    if (villa && (a.small == null || a.small === '') && a.area) a = Object.assign({}, a, { small: a.area <= 60 ? 'y' : 'n' });
    if (villa && (a.small == null || a.small === '')) return { need: ['small'].concat(need(a, ['price'])) };
    const capOk = a.region && a.region.code && !/^(11|28|41)/.test(a.region.code) ? +a.price <= 30000 : +a.price <= 60000;
    const firstSmall = villa && a.small === 'y' && capOk;
    const miss = need(a, ['price', 'houses']); if (miss.length) return { need: miss };
    /* 산 뒤 2·3주택(일시적 2주택 아님)이면 조정대상지역 여부로 1~3% ↔ 8%·12%가 갈려요 — 지역을 모르면 비조정으로 짐작하지 않고 물어요
       (정확성 전수 검증 12/10: '논현동 아파트 10억 2주택'이 지역 미선택 → 3,300만 원, 강남구 조정대상지역이면 8,400만 원) */
    if ((a.houses === '2' || a.houses === '3' || +a.houses >= 2 && a.houses !== '2t') && !(a.region && a.region.code) && !first) return { need: ['region'] };
    const adj = adjAt(E, a.region, E.today) === true, h = a.houses;
    const r = E.T.acqTax({ price: +a.price * 1e4, houses: h === '2t' ? 2 : Math.min(3, +h || 1), adj, temp: h === '2t', over85: a.over85 === 'y', first, firstSmall });
    return { head: `취득세(지방교육세 포함)는 ${wonW(r.total)}예요 — 세율 ${pct(r.rate, 2)}`,
      nums: [{ k: '취득세', v: wonW(r.acq - r.relief), s: r.why }, { k: '지방교육세', v: wonW(r.edu), s: '' }, { k: '농어촌특별세', v: wonW(r.farm), s: a.over85 === 'y' ? '전용 85㎡ 초과' : '전용 85㎡ 이하는 없어요' }],
      warn: (r.notes || []).slice(0, 2).map(yo).concat(['잔금일부터 60일 안에 신고·납부해야 해요.']),
      note: `집값 ${won(+a.price)} · ${a.region ? regTxt(a) + (adj ? '(조정대상지역)' : '(조정대상지역 아님)') : '지역 미선택(비조정으로 계산)'}`, src: ['acq11', 'acq13_2', 'acq'] };
  };

  S.exempt = (a, E) => {
    const miss = need(a, ['acq']); if (miss.length) return { need: miss };
    const adj = a.adj === 'y' ? true : a.adj === 'n' ? false : adjAt(E, a.region, a.acq);
    const hold2 = addY(a.acq, 2), rsd = rsDate(a), past = a.rs === 'past' && a.rsm != null, rs0 = rsd ? (rsd < a.acq ? a.acq : rsd) : '', live2 = adj === true ? (rs0 ? addY(rs0, 2) : past && a.rsm >= 24 ? a.acq : null) : null;
    const reach = adj === true ? (live2 && live2 > hold2 ? live2 : hold2) : hold2;
    const nums = [{ k: '보유 2년', v: ko(hold2), s: E.today >= hold2 ? '채웠어요' : `${diffD(E.today, hold2)}일 남았어요` }];
    if (adj === true) nums.push({ k: '거주 2년', v: live2 ? ko(live2) : '전입일 필요', s: live2 ? (E.today >= live2 ? '채웠어요' : `${diffD(E.today, live2)}일 남았어요`) : '살 때 조정대상지역이라 2년 이상 살아야 해요' });
    if (a.salep > 120000) nums.push({ k: '12억 원 넘는 집', v: '일부 과세', s: `팔 가격 ${won(a.salep)} 중 12억 원을 넘는 비율만큼 양도세가 나와요` });
    /* 산 값·팔 값을 알면 오늘 팔 때 세금(1주택 기준)까지 — 비과세 요건을 못 채우면 얼마가 나오는지(300문항 cgt-24: 부산 해운대 2021 취득·거주 안 함) */
    const rsKnown = a.rs === 'none' || !!rsd || past;
    if (a.acqp > 0 && a.salep > 0 && adj !== 'ask' && rsKnown && E.T && E.T.calcCGT) {
      const rsM = past ? +a.rsm : rs0 ? Math.max(0, Math.floor(diffD(rs0, E.today) / 30.4375)) : 0;
      const r = E.T.calcCGT({ acqDate: a.acq, acqPrice: a.acqp * 1e4, price: a.salep * 1e4, salePrice: a.salep * 1e4, saleDate: E.today, expenses: expOf(a), residMonths: rsM, living: rsM > 0, houses: 1, acqAdj: adj === true, adjAt: d => adjAt(E, a.region, d) === true, saleAdj: adjAt(E, a.region, E.today) === true });
      nums.unshift({ k: '오늘 팔 때 양도세(1주택 기준)', v: r.exempt === 'full' ? '0원(비과세)' : wonW(r.total), s: r.exempt === 'full' ? '1세대 1주택 비과세' : `양도세 + 지방소득세 · 차익 ${wonW(r.gain)}${adj === true && rsM < 24 ? ' · 살 때 조정대상지역인데 2년을 안 살아 비과세가 안 돼요' : ''}` });
    }
    return { head: adj === true && !live2 ? '살 때 조정대상지역이라 거주 2년까지 채워야 비과세예요' : (E.today >= reach ? '보유·거주 요건을 이미 채웠어요' : `${ko(reach)}부터 1세대 1주택 비과세 요건을 채워요`),
      nums, warn: ['기준일 당일·전날 잔금은 하루 차이로 비과세가 갈릴 수 있어요. 여유 있게 잡아 주세요.', adj === 'ask' ? '살 때 조정대상지역이었는지 자동으로 판단하지 못했어요(일부만 지정된 곳). 구청이나 세무사에게 확인해 주세요.' : '세대원 중 다른 집이 있으면 비과세가 안 될 수 있어요.'],
      note: `취득 ${ko(a.acq)}${rs0 ? ` · 전입 ${ko(rs0)}` : past ? ` · 실제로 산 기간 ${Math.floor(a.rsm / 12)}년` : a.rs === 'none' ? ' · 실거주 안 함' : ''} · 살 때 조정대상지역 ${adj === true ? '맞음' : adj === false ? '아님' : '확인 필요'}`, src: ['own1', 'cgt_law'] };
  };

  S.temp2 = (a, E) => {
    const miss = need(a, ['acq', 'newd']); if (miss.length) return { need: miss };
    const oa = yn(a.oa), na = yn(a.na), unknown = oa == null || na == null;
    const r = E.T.tempTwoDeadline(a.acq, unknown ? true : oa, a.newd, unknown ? true : na);
    const years = a.pre === 'y' ? 3 : r.years, end = addY(a.newd, years), left = diffD(E.today, end);
    return { head: `지금 집은 ${ko(end)}까지 팔아야 일시적 2주택 비과세를 받아요${left > 0 ? `(${left.toLocaleString()}일 남음)` : ''}`,
      nums: [{ k: '처분 기한', v: ko(end), s: `새 집 잔금일부터 ${years}년${years === 2 ? '(두 집 모두 조정대상지역 · 2026.8.4 이후 새 집 취득)' : ''}` },
        { k: '남은 날', v: left > 0 ? `${left.toLocaleString()}일` : '기한 지남', s: '' },
        { k: '종전 집 보유 1년 조건', v: r.before1y ? '못 채움' : '채움', s: '지금 집을 산 지 1년이 지난 뒤 새 집을 사야 특례가 돼요' }],
      warn: [unknown ? '조정대상지역 여부를 모르셔서 더 이른 2년 기준으로 계산했어요.' : '', '지금 집도 보유 2년(살 때 조정대상지역이면 거주 2년)을 채워야 비과세예요.', '기한 마지막 주에는 잔금이 밀릴 수 있어요. 한두 달 여유를 두세요.'].filter(Boolean),
      note: `지금 집 취득 ${ko(a.acq)} · 새 집 잔금 ${ko(a.newd)}${a.pre === 'y' ? ' · 2026.8.3 전 계약금' : ''}`, src: ['own1', 'tmp26', 'cgt155'] };
  };

  S.propTax = (a, E) => {
    const miss = need(a, ['pub', 'one']); if (miss.length) return { need: miss };
    const one = a.one === 'y', p = E.T.propertyTax({ price: a.pub * 1e4, one }), c = E.T.compTax({ prices: [a.pub * 1e4], one });
    return { head: `올해 보유세는 재산세 ${wonW(p.total)}${c.total > 0 ? ` + 종부세 ${wonW(c.total)}` : ', 종부세는 없어요'}`,
      nums: [{ k: '재산세(도시지역분·지방교육세 포함)', v: wonW(p.total), s: `7월 ${wonW(p.july)} · 9월 ${wonW(p.sept)}${p.special ? ' · 1세대1주택 특례세율' : ''}` },
        { k: '종합부동산세(농어촌특별세 포함)', v: wonW(c.total), s: `공제 ${wonW(c.ded)} — 공시가격이 공제보다 낮으면 없어요` }],
      warn: ['6월 1일에 집을 가진 사람이 그해 보유세를 내요. 사고팔 때 잔금일을 6월 1일 앞뒤로 살펴보세요.', '종부세 고령자·장기보유 세액공제는 나이·보유 기간을 넣어 세금 계산기에서 확인해 주세요.'],
      note: `공시가격 ${won(a.pub)} · ${one ? '1세대 1주택' : '다른 집도 있음(이 집만 계산)'}`, src: ['prop111', 'comp'] };
  };

  /* 양도세 필요경비(대표 12/24 10:50 '모든 곳 통일' — 세금·갈아타기 화면·AI 도구와 같은 규칙): 말한 값(a.exp 만 원)이 있으면 그 값, 없으면 공용 추정값(tax/exp-estimate.js) + 결과에 추정 안내 */
  { const sw0 = S.sellWhen, ex0 = S.exempt;
    const note = a => { const X = XEST(); return a.exp == null && a.acqp > 0 && X ? X.note(X.estimate(a.acqp, a.acq)) : ''; };
    S.sellWhen = (a, E) => { const r = sw0(a, E); const n = r && !r.need && !r.err ? note(a) : ''; if (n) r.warn = (r.warn || []).concat([n]); return r; };
    S.exempt = (a, E) => { const r = ex0(a, E); const n = r && !r.need && !r.err && a.salep > 0 ? note(a) : ''; if (n) r.warn = (r.warn || []).concat([n]); return r; }; }
  S.transferTax = (a, E) => {
    const miss = need(a, ['acq', 'acqp', 'salep']); if (miss.length) return { need: miss };
    return Object.assign(S.sellWhen(a, E), { src: ['cgt_law', 'cgt104', 'cgt_easy'] });
  };

  S.jeonseRenew = (a, E) => {
    const miss = need(a, ['end']); if (miss.length) return { need: miss };
    const from = addM(a.end, -6), to = addM(a.end, -2), t = E.today;
    const st = t < from ? `${diffD(t, from)}일 뒤부터 요구할 수 있어요` : t <= to ? `지금 요구할 수 있어요(마감까지 ${diffD(t, to)}일)` : '요구 기간이 지났어요';
    const nums = [{ k: '계약갱신요구 기간', v: `${ko(from)} ~ ${ko(to)}`, s: st }];
    if (a.dep > 0) nums.push({ k: '갱신 때 올릴 수 있는 최대', v: won(Math.floor(a.dep * 0.05)), s: `보증금 ${won(a.dep)} → 최대 ${won(Math.floor(a.dep * 1.05))}(5% 상한)` });
    return { head: t <= to ? `${ko(to)}까지 계약갱신을 요구하면 2년 더, 최대 5%까지만 올려요` : '갱신 요구 기간이 지났어요 — 집주인과 새로 합의하거나 이사를 준비해요',
      nums, warn: ['갱신요구권은 한 번만 쓸 수 있어요. 문자·내용증명처럼 남는 방법으로 요구해 두세요.', '집주인(직계가족 포함)이 직접 살겠다고 하면 거절될 수 있어요. 그 뒤 2년 안에 다른 사람에게 세를 주면 손해배상을 청구할 수 있어요.', '이사를 고민한다면 지금 동네 전세 시세가 어떻게 바뀌었는지 먼저 비교해 보세요.'],
      note: `만기 ${ko(a.end)}${a.dep ? ` · 보증금 ${won(a.dep)}` : ''}`, src: ['renew', 'renew2', 'lh7'] };
  };

  S.rentRaise = (a, E) => {
    const miss = need(a, ['dep']); if (miss.length) return { need: miss };
    const nums = [{ k: '한 번에 올릴 수 있는 최대(보증금)', v: won(Math.floor(a.dep * 0.05)), s: `${won(a.dep)} × 5% — 갱신 때와 계약 중 증액 모두` }];
    if (a.wrent > 0) nums.push({ k: '월세를 올린다면 최대', v: won(Math.floor(a.wrent * 0.05 * 10) / 10), s: `월 ${won(a.wrent)} × 5%` });
    let warn = ['계약 중 증액은 약정한 날(또는 직전 증액)부터 1년이 지나야 다시 요구할 수 있어요.', '5% 상한은 갱신·계약 중 증액에 적용돼요. 새 세입자와의 새 계약에는 적용되지 않아요.'];
    if (E.base && E.base.v > 0) {
      const cap = Math.min(10, E.base.v + 2) / 100;
      nums.push({ k: '보증금 일부를 월세로 바꿀 때 상한 전환율', v: pct(cap, 1), s: `연 10%와 한국은행 기준금리(${E.base.v}%, ${E.base.at.slice(0, 4)}년 ${+E.base.at.slice(4, 6)}월) + 2%p 중 낮은 쪽 — 보증금 1,000만 원을 바꾸면 월세 최대 ${won(Math.floor(1000 * cap / 12 * 10) / 10)}` });
    } else warn.push('보증금을 월세로 바꿀 때 상한 전환율은 연 10%와 기준금리 + 2%p 중 낮은 쪽이에요.');
    return { head: `보증금은 최대 ${won(Math.floor(a.dep * 0.05))}까지만 올릴 수 있어요(5% 상한)`, nums, warn, note: `보증금 ${won(a.dep)}${a.wrent ? ` · 월세 ${won(a.wrent)}` : ''}`, src: ['lh7', 'lhd8', 'lhd9', 'bok'] };
  };

  /* 보증금 걱정(deposit_safe) = 전세 안전 점검 화면(jeonse/safety/)과 같은 계산 파일 assets/jsafe-core.js(E.JS).
     같은 입력이면 같은 신호·값·글자(tools/jsafe-test.js ④가 화면 입력 규칙과 대조) · '같은 조건으로 전세 안전 점검 보기' 주소에는 금액 없음(금액은 이 탭에 30분만) */
  S.depositSafe = (a, E) => {
    const miss = need(a, ['htype', 'dep']); if (miss.length) return { need: miss };
    if (!(a.pub > 0) && !(a.kb > 0)) return { need: ['pub'] };
    const JS = E.JS || (typeof root !== 'undefined' && root.JDJ_JSAFE) || null; if (!JS || !E.H) return { err: 'jsafe' };
    const x = JS.fromGuide(a, E), rep = JS.build(x, { H: E.H, KK: E.KK });
    return { head: rep.head, jsafe: rep, same: JS.sameOf(a, x),
      nums: rep.items.map(i => ({ k: `${i.t} · ${i.lvT}`, v: i.v, s: i.s })),
      warn: ['계약 전 등기부등본(근저당·압류)과 집주인 세금 체납 여부를 꼭 확인하세요.', '건축물대장(세움터 무료 열람·정부24 발급)에 \'위반건축물\' 표시가 없는지도 보세요. 있으면 전세보증 가입이 거절될 수 있어요.', '잔금 날 전입신고·확정일자를 함께 하고, 그날 집주인이 대출을 더 받지 않는다는 특약을 넣어 두세요.', '가입 심사는 HUG가 해요. 이 결과는 공식 기준으로 미리 본 값이에요.'],
      note: `${({ apt: '아파트', offi: '오피스텔', villa: '빌라', house: '단독·다가구' })[a.htype]} · 보증금 ${won(a.dep)}${a.senior ? ` · 선순위 ${won(a.senior)}` : ''}`, src: ['hug', 'lh3', 'molit_rt'] };
  };

  S.contractCheck = (a, E) => {
    const miss = need(a, ['dep', 'szone']); if (miss.length) return { need: miss };
    const z = SMALL[a.szone], ok = a.dep <= z[0];
    return { head: ok ? `보증금 ${won(a.dep)}은 최우선변제 대상이에요 — 경매가 돼도 ${won(z[1])}까지 먼저 받아요` : `보증금 ${won(a.dep)}은 최우선변제 기준(${won(z[0])} 이하)을 넘어요 — 확정일자 순서가 중요해요`,
      nums: [{ k: '최우선변제 기준(보증금)', v: `${won(z[0])} 이하`, s: z[2] }, { k: '먼저 받는 금액', v: won(z[1]), s: '집값(경매가)의 절반까지만이에요' }, { k: '전입신고 기한', v: '이사한 날부터 14일 안', s: '대항력은 전입신고 다음 날 0시부터 생겨요' }],
      warn: ['최우선변제 기준은 근저당이 처음 잡힌 날의 기준을 따라요. 오래된 근저당이 있으면 더 낮은 기준이 적용될 수 있어요.', '잔금 날 전입신고와 확정일자를 같은 날 하세요.', '계약 직전에 등기부등본을 다시 떼어 근저당·가압류가 새로 생기지 않았는지 보세요.'],
      note: `보증금 ${won(a.dep)} · ${z[2]}`, src: ['lhd11', 'lh3', 'jumin16'] };
  };

  S.wolseConv = (a, E) => {
    const miss = need(a, ['dep', 'wdep', 'wrent']); if (miss.length) return { need: miss };
    const J = +a.dep, D = +a.wdep, W = +a.wrent; if (!(J > D)) return { need: ['wdep'] };
    const rate = a.jrate > 0 ? +a.jrate : null;
    const RC = E.RC && E.RC.compare ? E.RC.compare({ jeon: J, wDep: D, wRent: W, rate: rate == null ? '' : rate }) : null;   // 전월세 화면(jeonse/)과 같은 계산(assets/rent-core.js compare)
    const gap = RC ? RC.gap : J - D, be = RC ? RC.be : W * 12 / gap * 100;
    const nums = [{ k: '손익이 같아지는 금리(전환율)', v: `연 ${Math.round(be * 100) / 100}%`, s: `월세 ${won(W)} × 12 ÷ (전세 ${won(J)} − 월세 보증금 ${won(D)})` }];
    let head = `전세대출 금리가 연 ${Math.round(be * 100) / 100}%보다 낮으면 전세가 덜 들어요`;
    if (rate != null) {
      const jc = RC && RC.jCost != null ? RC.jCost : gap * rate / 100 / 12, diff = RC && RC.diff != null ? RC.diff : W - jc;
      nums.push({ k: '전세로 갈 때 매달 이자', v: won(Math.round(jc * 10) / 10), s: `더 내는 보증금 ${won(gap)} × 연 ${rate}% ÷ 12` });
      nums.push({ k: '매달 차이', v: won(Math.round(Math.abs(diff) * 10) / 10), s: diff > 0 ? '전세가 덜 들어요' : diff < 0 ? '월세가 덜 들어요' : '같아요' });
      head = Math.abs(diff) < 0.5 ? '두 방법의 매달 비용이 거의 같아요' : `${diff > 0 ? '전세' : '월세'}가 한 달에 ${won(Math.round(Math.abs(diff) * 10) / 10)} 덜 들어요`;
    }
    /* 오를 것으로 보는 월세(wrentNew): 지금 월세 계산은 그대로 두고, 오른 경우를 한 줄 더(확정 아님) + 갱신 때 인상 상한 5%(engine #174 PR #281) */
    const WN = +a.wrentNew > 0 && +a.wrentNew !== W ? +a.wrentNew : 0, warnX = [];
    if (WN) {
      const be2 = WN * 12 / gap * 100;
      nums.push({ k: `월세가 ${won(WN)}이 되면(확정 아님)`, v: `연 ${Math.round(be2 * 100) / 100}%`, s: `손익이 같아지는 금리 · 월세 ${won(WN)} × 12 ÷ ${won(gap)}` });
      if (rate != null) { const jc2 = gap * rate / 100 / 12, d2 = WN - jc2; nums.push({ k: `${won(WN)}일 때 매달 차이`, v: won(Math.round(Math.abs(d2) * 10) / 10), s: d2 > 0 ? '전세가 덜 들어요' : d2 < 0 ? '월세가 덜 들어요' : '같아요' }); }
      const cap = Math.floor(W * 1.05 * 10000) / 10000, capT = Number.isInteger(cap) ? won(cap) : `${Math.floor(cap).toLocaleString('en-US')}만 ${Math.round((cap % 1) * 10000).toLocaleString('en-US')}원`;
      if (WN > W) warnX.push(`같은 집에서 계약갱신요구권으로 갱신하면 월세는 5%까지만 올릴 수 있어요(지금 ${won(W)} → 최대 ${capT}, 시·도 조례로 더 낮을 수 있어요). ${won(WN)}으로 정해지기 전에 갱신요구권을 쓸 수 있는지(한 번만 쓸 수 있어요) 먼저 확인하세요.`);
    }
    return { head, nums, warn: warnX.concat(['전세는 보증금을 돌려받지 못할 위험이 있어요. 보증보험 가입 가능 여부도 함께 보세요.', '월세는 연말정산 월세 세액공제를 받을 수 있는지(소득·주택 기준) 확인해 보세요.']),
      note: `전세 ${won(J)} · 월세 보증금 ${won(D)} · 지금 월세 ${won(W)}${WN ? ` · 오를 것으로 보는 월세 ${won(WN)}` : ''}${rate != null ? ` · 금리 연 ${rate}%` : ''}`, src: ['lhd9'] };
  };

  S.rentToBuy = (a, E) => {
    const miss = need(a, ['dep', 'income']); if (miss.length) return { need: miss };
    /* 상담 중에 알려 준 다른 대출 1년 원리금·잔액(묻지 않은 칸 side_)도 DSR·안내에 넣어요(engine #174 PR #245) */
    const a2 = Object.assign({}, a, { own: 'none', debt: +a.debt || +a.side_debt || 0, dbal: +a.dbal || +a.side_dbal || (!a.incomePair ? +a.spouseDbal : 0) || 0 });
    /* 전세대출 잔액(jloan)은 보증금을 돌려받을 때 먼저 갚아요 — 쓸 돈 = 보증금 − 전세대출 + 모은 돈(engine #174 PR #281) */
    const JL = +a.jloan || +a.side_jloan || 0, use = (+a.dep || 0) - JL + (+a.cash || 0);
    /* 전세대출 잔액이 보증금보다 크면 보증금으로 몰래 줄여 계산하지 않아요 — 두 금액을 다시 확인한 뒤 계산(engine #174 PR #284, ChatGPT 재현) */
    if (JL > (+a.dep || 0)) {
      return { head: '전세대출 잔액이 보증금보다 많아요. 두 금액을 다시 확인해 주세요',
        nums: [{ k: '보증금', v: won(+a.dep || 0) }, { k: '전세대출 잔액', v: won(JL), s: `보증금보다 ${won(JL - (+a.dep || 0))} 많아요` }, { k: '모은 돈', v: won(+a.cash || 0) }],
        warn: ['보증금 전체 금액인지, 잔금일까지 돌려받을 금액인지 확인해 주세요. 보통 전세대출은 보증금의 80% 안에서 나와요.', '금액이 맞다면 보증금을 돌려받아도 전세대출을 다 갚지 못해 모은 돈으로 나머지를 갚아야 해요. 확인하기 전에는 매수 예산을 계산하지 않아요.'],
        note: `무주택 · 연 소득 ${won(+a.income)}`, src: ['fsc_dsr', 'loan'], noCalc: true };
    }
    const B = budgetCalc(a2, E, use);
    if (a.incomePair && use > 0) {
      const { own, spouse } = a.incomePair;
      const spouseDebtUnknown = a.spouseDbal > 0 && a.spouseAnnual == null;
      const combined = spouseDebtUnknown ? null : budgetCalc(Object.assign({}, a2, {
        income: own + spouse, debt: a2.debt + (+a.spouseAnnual || 0),
      }), E, use);
      return {
        head: '부부 소득 합산이 가능한지 먼저 확인해 주세요',
        ex: "합산이 된다면 '합산으로 계산해 줘', 안 된다면 '본인 소득만으로 계산해 줘'라고 말씀해 주세요. 그 소득으로 바로 다시 계산해 드려요.",
        nums: [
          { k: '쓸 수 있는 돈', v: won(use), s: `보증금 ${won(+a.dep)} − 전세대출 ${won(JL)} + 모은 돈 ${won(+a.cash || 0)}` },
          { k: '본인만 가정한 최대 집값', v: won(B.P), s: `본인 연 소득 ${won(own)}` },
          { k: '합산 가정 최대 집값', v: combined ? won(combined.P) : '배우자 대출의 1년 원리금 확인 필요', s: `합산 가정 연 소득 ${won(own + spouse)} · 배우자 연 소득 ${won(spouse)}` },
          ...(combined ? [{ k: '두 가정의 차이', v: won(Math.abs(combined.P - B.P)) }] : []),
        ],
        warn: ['은행과 상품마다 배우자 소득 합산 기준이 달라요. 배우자 대출이 있다면 함께 확인해 주세요. 두 값은 현재 입력과 같은 계산 규칙으로 비교한 참고값이에요.'],
        src: ['fsc_dsr', 'loan'],
        noCalc: true,
      };
    }
    /* 쓸 돈이 0원이면 '대출 한도가 안 나와요'만 말하지 않고 왜 0원인지(보증금 − 전세대출 + 모은 돈)를 보여 줘요(engine #174 PR #282) */
    const useN = { k: '쓸 수 있는 돈', v: won(use), s: `보증금 ${won(+a.dep)}${JL ? ` − 전세대출 ${won(JL)}` : ''} + 모은 돈 ${won(+a.cash || 0)}` };
    return { head: B.P ? `${JL ? '전세대출을 갚고 남는 보증금과' : '보증금과'} 모은 돈을 합치면 ${a.region && a.region.name ? regTxt(a) + '에서' : '수도권 비규제지역 기준으로'} ${won(B.P)}까지 살 수 있어요`
        : use <= 0 ? `${JL ? '보증금으로 전세대출을 갚고 나면 남는 돈이 없어서' : '보증금과 모은 돈이 없어서'} 쓸 돈이 0원이에요. 대출만으로는 집을 살 수 없어서(대출은 집값의 일부까지만 나와요) 지금은 최대 집값을 계산할 수 없어요`
        : '지금 조건으로는 대출 한도가 나오지 않아요',
      nums: B.P ? [useN, { k: '최대 집값', v: won(B.P), s: `대출 ${won(B.n.loan.L)} 포함, 취득세·중개보수 뺀 값` }] : [useN],
      warn: [dbalWarn(a2), use <= 0 ? '모은 돈이 생기면 그 금액을 알려 주세요. 같은 조건으로 다시 계산해요.' : '', '보증금을 돌려받는 날과 새 집 잔금일을 맞춰야 해요. 집주인과 만기일·반환일을 먼저 확인하세요.', '집을 사면 청약 무주택 기간이 끊겨요. 가점이 높다면 청약과 먼저 비교해 보세요.'].filter(Boolean),
      note: `무주택 · 연 소득 ${won(+a.income)}${a2.debt ? ` · 다른 대출 원리금 ${won(a2.debt)}/년` : ''} · ${GNAME[B.g]}`, src: ['fsc_dsr', 'loan'], noCalc: !B.P };   // 살 수 있는 집값이 없으면 '이 예산 맞춤 단지 찾기'를 붙이지 않아요
  };

  S.moveTime = (a, E) => {
    const miss = need(a, ['deal', 'amt', 'mdate']); if (miss.length) return { need: miss };
    const f = brokerFee(a.deal === 'sale' ? 'sale' : 'lease', +a.amt, 0, E);
    const nums = [{ k: '중개보수(최대)', v: won(f.fee), s: `${VAT_LINE} · 상한 ${pct(f.rate, 1)}${f.cap ? ` · 한도 ${won(f.cap)}(부가세 전)` : ''}` }, { k: '전입신고', v: `${ko(addD(a.mdate, 14))}까지`, s: '이사한 날부터 14일 안' }];
    if (a.deal === 'sale') nums.push({ k: '취득세 납부', v: `${ko(addD(a.mdate, 60))}까지`, s: '잔금일부터 60일 안' });
    else nums.push({ k: '확정일자·전월세 신고', v: `${ko(addD(a.mdate, 30))}까지`, s: '계약한 날부터 30일 안 신고(보증금 6천만 원 초과 또는 월세 30만 원 초과)' });
    return { head: `${ko(a.mdate)} 이사면 전입신고는 ${ko(addD(a.mdate, 14))}까지예요`, nums,
      warn: ['이사 날짜가 정해지면 이사 업체 견적을 2~3곳 비교해 보세요. 손 없는 날·월말은 비싸요.', '잔금 전 마지막으로 등기부등본을 다시 확인하세요.'],
      note: `${({ sale: '매매', jeonse: '전세', wolse: '월세' })[a.deal]} ${won(+a.amt)} · ${ko(a.mdate)}`, src: ['broker20', 'jumin16', 'acq'] };
  };

  S.brokerFee = (a, E) => {
    const miss = need(a, ['deal', 'amt']); if (miss.length) return { need: miss };
    const f = a.deal === 'sale' ? brokerFee('sale', +a.amt, 0, E) : brokerFee('lease', +a.amt, a.deal === 'wolse' ? +a.wrent || 0 : 0, E);
    return { head: `중개보수는 최대 ${won(f.fee)}이에요(부가세 10% 포함)`,
      nums: [{ k: '중개보수(최대)', v: won(f.fee), s: VAT_LINE }, { k: '부가세 전', v: won(f.feeBase), s: `상한 요율 ${pct(f.rate, 1)}${f.cap ? ` · 한도 ${won(f.cap)}` : ''}` },
        { k: '거래 금액', v: won(f.amt), s: a.deal === 'wolse' ? `보증금 + 월세 × ${f.amt === +a.amt + (+a.wrent || 0) * 70 ? 70 : 100}` : '' }],
      warn: ['상한 요율 안에서 중개사와 협의해 정해요. 계약 전에 금액을 미리 정해 두세요.', '상한 요율은 시·도 조례로 정하는데, 2021년 10월 개정 뒤 시·도 주택 요율이 같아요. 중개사무소에 붙은 요율표로 한 번 더 확인하세요.'],
      note: `${({ sale: '매매', jeonse: '전세', wolse: '월세' })[a.deal]} ${won(+a.amt)}${a.deal === 'wolse' ? ` · 월세 ${won(+a.wrent || 0)}` : ''}`, src: ['broker20', 'brokerSeoul'] };
  };

  S.highBargain = (a, E) => {
    if (!a.facts || !a.facts.price) return { need: ['danji'] };
    const F = a.facts, nums = [{ k: '최근 실거래 시세', v: won(F.price), s: `${F.apt} ${F.band} · 3개월 실거래 중간값` }];
    if (F.range && F.range.hi) nums.push({ k: '최근 1년 범위', v: `${won(F.range.lo)} ~ ${won(F.range.hi)}`, s: `${F.range.months}개월 거래 기준` });
    let head = `${F.apt} ${F.band} 최근 시세는 ${won(F.price)}예요`;
    if (a.price > 0) {
      const d = Math.round((a.price / F.price - 1) * 10000) / 10000;
      nums.push({ k: '넣은 가격과 시세 차이', v: (d >= 0 ? '+' : '') + pct(d, 1), s: d <= -0.1 ? '집예보 급매 기준(최근 3개월 같은 평형 중간값보다 10% 이상 낮음)에 들어가요' : F.range && a.price > F.range.hi ? '최근 1년 최고가보다 높아요 — 신고가 수준이에요' : '최근 거래 범위 안이에요' });
      head = d <= -0.1 ? `이 가격은 최근 시세보다 ${pct(-d, 1)} 낮아요 — 급매 기준에 들어가요` : F.range && a.price > F.range.hi ? '이 가격은 최근 1년 최고가보다 높아요' : `이 가격은 최근 시세와 ${pct(Math.abs(d), 1)} 차이예요`;
    }
    const ref = F.fv != null ? [{ k: '미래가치 점수(참고)', v: `${F.fv}점`, s: `${F.fvBase || ''} 중 순위${F.track ? ` · 과거 성적 ${F.track.n}번 중 ${F.track.hit}번 맞음` : ''}` }] : [];
    return { head, nums, ref, warn: ['층·향·수리 상태에 따라 같은 평형도 값이 달라요.', '급매는 이유(세입자·하자·급한 사정)가 있는지 꼭 물어보세요.'], note: '국토교통부 실거래 신고 기준 · 신고 기한(30일) 때문에 최근 거래는 늘어날 수 있어요', src: ['molit_rt'] };
  };

  S.areaMove = (a, E) => {
    const rg = a.work || a.region; if (!rg) return { need: [a.work === undefined && a.region === undefined ? 'region' : 'work'] };
    const g = E.IX && E.IX.sgg && E.IX.sgg[rg.code], nums = [];
    if (g && Array.isArray(g.s) && g.s.length) { const s = g.s, last = s[s.length - 1]; nums.push({ k: `${rg.name} 아파트 3.3㎡당 가격`, v: won(last), s: '최근 실거래 중간값' }); if (g.r && g.r.jr) nums.push({ k: '전세가율', v: `${g.r.jr}%`, s: `전세 3.3㎡당 가격 약 ${won(Math.round(last * g.r.jr / 100))}` }); }
    if (a.btype === 'buy' && a.cash > 0 && a.income > 0) { const B = budgetCalc(Object.assign({ own: 'none' }, a, { region: rg }), E, +a.cash); if (B.P) nums.push({ k: '내 예산 최대 집값', v: won(B.P), s: g && g.s ? `3.3㎡당 가격 기준 약 ${Math.floor(B.P / g.s[g.s.length - 1])}평` : '' }); }
    if (a.btype === 'jeonse' && a.cash > 0 && g && g.s && g.r && g.r.jr) { const jp = g.s[g.s.length - 1] * g.r.jr / 100; nums.push({ k: '내 돈으로 구할 수 있는 전세 넓이', v: `약 ${Math.floor(a.cash / jp)}평`, s: `전세 3.3㎡당 가격 약 ${won(Math.round(jp))} 기준(대출 제외)` }); }
    return { head: `${rg.name} 기준으로 시세와 내 예산을 맞춰 봤어요`, nums, warn: ['학교 배정은 주소(학구)마다 달라요. 계약 전에 교육지원청 학구도를 확인해 주세요.', '구 평균이라 단지마다 차이가 커요. 지도에서 단지별 시세를 함께 보세요.'], note: '국토교통부 실거래 기준 구 전체 값', src: ['molit_rt', 'loan'] };
  };

  S.redevStage = (a, E) => {
    const miss = need(a, ['stage']); if (miss.length) return { need: miss };
    const ST = (E.RD && E.RD.STAGES) || {}, cur = +a.stage, keys = Object.keys(ST).map(Number).filter(k => k >= 3).sort((x, y) => x - y);
    const left = keys.filter(k => k > cur), Z = a.zone && +a.zone.st === cur ? a.zone : null;
    return { head: `${Z ? `${Z.n}${Z.gn ? `(${Z.gn})` : ''}은 지금 ` : ''}${ST[cur] || ''} 단계예요 — 착공까지 ${left.length}단계 남았어요`,
      same: Z ? { t: `${Z.n} 구역 정보 보기(단계 이력·고시)`, s: '서울시 정비사업 추진현황의 단계 이력·면적·세대수', href: `villa/z/${encodeURIComponent(Z.id)}/` } : undefined,
      nums: [{ k: '남은 단계', v: left.length ? left.map(k => ST[k]).join(' → ') : '착공', s: '' }, { k: '조합원 입주권이 생기는 때', v: '관리처분인가', s: cur >= 8 ? '이미 지났어요 — 지금은 입주권으로 거래돼요' : '그 전까지는 주택(또는 토지)으로 거래돼요' }],
      info: [{ t: '관리처분인가 뒤의 조합원입주권도 양도세 비과세 판정 때 주택 수에 들어가요.', ok: true, src: 'cgt89_2' }, { t: '2021년 1월 1일 이후 취득한 분양권도 주택 수에 들어가요.', ok: true, src: 'cgt89_2' }],
      warn: ['조합원 지위 양도 제한(투기과열지구 재건축 조합설립 뒤 등)이 있는지 구역마다 꼭 확인하세요.', '단계마다 걸리는 시간은 구역마다 크게 달라요. 구역 지도에서 비슷한 구역의 과거 기간을 보세요.'].concat(Z ? ['구역 단계는 서울시 정비사업 추진현황 자료 기준이라 최근 고시가 늦게 반영될 수 있어요. 토지이음 고시로 한 번 더 확인하세요.'] : []), note: Z ? '서울시 정비사업 추진현황(구역 단계) · 정비사업 단계 기준' : '서울시 정비사업 단계 기준', src: ['redev_law', 'cgt89_2', 'cleanup'] };
  };

  /* 재개발 예산(3~5억 재개발 투자)·재건축 몸테크 — 계산은 assets/guide-redev.js(scenarios.json ext:"redev"). 구역·실거래·정책 자료(E.RX)가 있어야 해요 */
  const GX = () => root.JDJ_GREDEV || null;
  S.redevBudget = (a, E) => GX() ? GX().solve('redev_budget', a, E) : { err: 'noext' };
  S.rebuildLive = (a, E) => GX() ? GX().solve('rebuild_live', a, E) : { err: 'noext' };
  /* 보유 현금 + 담보대출로 살 수 있는 서울 아파트(대표 질문) — 계산은 assets/guide-budget.js(scenarios.json ext:"budget"). 단지 자료(E.BX)가 있어야 해요 */
  /* 분양 문자 받았는데 괜찮은 조건인지(ad_check) — 받은 분양 광고 확인하기(bunyang/check/)와 같은 화면 조각 assets/adcheck-view.js 를 해법 자리에 그대로 띄워요(guide.js showResult 의 r.mount).
     광고 글은 묻는 칸으로 받지 않아요(이 탭 저장·기억에 남지 않게). 대화·즉답에서는 아래 카드와 '자세히 보기'로 같은 화면을 열어요 */
  S.adCheck = () => ({ head: '받은 분양 광고 글을 붙여 넣으면 공개 자료와 맞춰 확인해 드려요', mount: 'adcheck',
    nums: [{ k: '확인하는 것', v: '가격·잔금 유예·실거주·역 거리·개발 호재·미분양', s: '광고 문구마다 확인한 사실과 확인할 점으로 나눠요' }, { k: '광고 글', v: '이 기기 안에서만 읽어요', s: '서버로 보내지 않고 저장하지도 않아요' }],
    warn: ['광고 문구는 계약 조건이 아니에요. 입주자모집공고문과 분양 계약서가 최종 기준이에요.', '잔금 유예·중도금 무이자 같은 조건은 계약서에 금액·기한이 글로 적혀 있는지 확인하세요.'],
    note: '광고 글은 결과 화면에서 붙여 넣어요', src: ['cy', 'molit_rt', 'fsc_dsr', 'cy_rule'] });
  S.budgetApts = (a, E) => root.JDJ_GBUDGET ? root.JDJ_GBUDGET.solve('budget_apts', a, E) : { err: 'noext' };

  S.switchOrder = (a, E) => {
    const miss = need(a, ['newprice', 'income']); if (miss.length) return { need: miss };
    const code = (a.newreg && a.newreg.code) || (a.region && a.region.code);
    const sell = E.L.limit({ price: +a.newprice, code, own: 'none', income: +a.income, debt: +a.debt || 0, rate: a.lrate > 0 ? +a.lrate : DEF_RATE() });
    const keep = E.L.limit({ price: +a.newprice, code, own: 'one', income: +a.income, debt: +a.debt || 0, rate: a.lrate > 0 ? +a.lrate : DEF_RATE() });
    const oa = adjAt(E, a.region, E.today) === true, na = adjAt(E, a.newreg || a.region, E.today) === true;
    const t = E.T.tempTwoDeadline('2000-01-01', oa, E.today, na);
    return { head: `먼저 팔면 대출 ${won(Math.floor(sell.L))}, 먼저 사면 ${won(Math.floor(keep.L))}까지예요`,
      nums: [{ k: '먼저 팔고 살 때(무주택)', v: won(Math.floor(sell.L)), s: `담보 비율 ${pct(sell.ltv)}` }, { k: '먼저 사고 팔 때(1주택·처분 조건)', v: won(Math.floor(keep.L)), s: `담보 비율 ${pct(keep.ltv)} · 기존 집을 기한 안에 판다는 약정` },
        { k: '먼저 사면 지금 집 처분 기한', v: `새 집 잔금일부터 ${t.years}년`, s: `오늘 잔금이면 ${ko(addY(E.today, t.years))}까지(지금 집 ${oa ? '조정' : '비조정'} → 새 집 ${na ? '조정' : '비조정'})` }],
      warn: ['먼저 팔면 이사 사이에 잠깐 살 곳(전세·단기 임대)과 비용이 필요해요.', '먼저 사면 기한 안에 못 팔 때 비과세가 사라지고 대출 약정 위반이 될 수 있어요.', '두 거래의 잔금일을 같은 날로 맞추는 방법도 있어요.'],
      note: `새 집 ${won(+a.newprice)} · 연 소득 ${won(+a.income)}`, src: ['loan', 'own1', 'tmp26'] };
  };

  /* ---------- 즉답(입력하자마자 첫 카드) ----------
     1) 문장·기억 값만으로 정확히 계산되면 그 카드(exact)
     2) 값이 모자라면 공개 자료·법령으로 먼저 보여 줄 수 있는 카드(ex: '예시' 또는 '일부' 표시) + 더 필요한 칸(need)
     예시 값은 공개 실거래(구 아파트 3.3㎡당 가격 중간값)·법령 숫자에서만 만들고, 무엇을 가정했는지 ex 글자에 적어요. */
  const PY_M2 = 3.3058;   // 엔진 구 평당가 → 84㎡ 금액(엔진과 같은 값으로 되돌림)
  /** 구 아파트 전용 84㎡ 예시 가격(만원): index.json 구 평당가(3.3㎡, 최근 실거래 중간값) × 84 ÷ 3.3058 */
  function regionExample(E, rg) {
    const g = rg && E.IX && E.IX.sgg && E.IX.sgg[rg.code]; if (!g || !Array.isArray(g.s) || !g.s.length) return null;
    const ppy = g.s[g.s.length - 1]; if (!(ppy > 0)) return null;
    const mo = E.IX.months ? E.IX.months[E.IX.months.length - 1] : '';
    return { price: Math.round(ppy * 84 / PY_M2 / 100) * 100, ppy, at: mo, txt: `${rg.name} 아파트 3.3㎡당 실거래 중간값 ${won(ppy)}${mo ? `(${mo.slice(0, 4)}년 ${+mo.slice(4)}월)` : ''} × 전용 84㎡` };
  }
  const Q = {};
  Q.sellWhen = (a, E) => {
    if (!(a.acqp > 0 && a.salep > 0)) return null;
    const T = E.T, today = E.today;
    const rows = [2, 5, 10].map(y => { const r = T.calcCGT({ acqDate: addY(today, -y), acqPrice: a.acqp * 1e4, saleDate: today, salePrice: a.salep * 1e4, expenses: 0, residMonths: y * 12, houses: 1, acqAdj: false, saleAdj: false }); return { y, r }; });
    return { ex: '산 날을 모르셔서, 1세대 1주택으로 보유·거주 2·5·10년을 가정한 예시예요', need: ['acq'],
      head: `${won(a.acqp)}에 산 집을 ${won(a.salep)}에 팔면, 1주택 양도세는 보유·거주 기간에 따라 ${wonW(rows[2].r.total)} ~ ${wonW(rows[0].r.total)}예요`,
      nums: rows.map(x => ({ k: `보유·거주 ${x.y}년이면`, v: wonW(x.r.total), s: `장기보유특별공제 ${Math.round((x.r.ltdRate || 0) * 100)}%${x.r.exempt === 'partial' ? ' · 12억 원 넘는 부분만 과세' : x.r.exempt === 'full' ? ' · 비과세' : ''}` })),
      warn: ['산 날을 넣으면 세금이 줄어드는 정확한 날짜까지 계산해 드려요.'], src: ['cgt_law', 'cgt_easy'] };
  };
  Q.transferTax = Q.sellWhen;
  function priceOrExample(a, E) {
    if (a.price > 0) return { price: +a.price, ex: '' };
    const x = regionExample(E, a.region); return x ? { price: x.price, ex: `예시 집값: ${x.txt}` } : null;
  }
  Q.loanLimit = (a, E) => {
    const P = priceOrExample(a, E); if (!P) return null;
    const own = a.own === 'first' ? 'first' : a.own || 'none', inc = a.income > 0 ? +a.income : 1e7;
    const r = E.L.limit({ price: P.price, code: a.region && a.region.code, g: a.region && a.region.code ? undefined : E.L.ANY_GROUP, own, income: inc, debt: +a.debt || 0, rate: a.lrate > 0 ? +a.lrate : DEF_RATE() });   // 금리: 말한 값 또는 엔진 기본 가정(AI 본문 loan_limit 과 같은 값, calc #385 H1)
    const noInc = !(a.income > 0), unk = !!a.debtUnk && !(+a.debt > 0);
    if (unk) { const cap = Math.floor(Math.min(r.a, r.b)), pay = E.L.monthly ? Math.round(E.L.monthly(cap, r.c.rate, r.term)) : Math.round(r.pay);
      return { ex: [P.ex, own === 'none' && !a.own ? '무주택으로 가정' : ''].filter(Boolean).join(' · '), need: [a.price > 0 ? '' : 'price'].filter(Boolean),
        head: `${won(P.price)} 집이면 담보 기준(LTV) 상한은 ${won(cap)}이에요 — 기존 대출 원리금(한 해 갚는 돈)을 몰라 소득 기준(DSR) 한도는 아직 확정 전이에요`,
        nums: [{ k: '담보·가격대 기준 상한(LTV)', v: won(cap), s: `담보 비율 ${pct(r.ltv)} · ${GNAME[r.g]} — 소득 기준(DSR) 확인 전` }, { k: '필요한 내 돈(집값 − 상한)', v: won(Math.max(0, P.price - cap)), s: '취득세·중개보수는 따로예요' }, { k: '상한까지 빌리면 매달', v: won(pay), s: `${r.term}년 원리금 균등 · 금리 연 ${r.c.rate}%${a.lrate > 0 ? '' : '(가정)'}` }],
        warn: ['기존 대출이 있다고 하셨는데 한 해 원리금(또는 매달 납입액)을 몰라 소득 기준(DSR)에 넣지 못했어요 — 알려 주시면 실제 한도는 이보다 줄 수 있어요.'], src: ['fsc_dsr', 'loan'] }; }
    return { ex: [P.ex, noInc ? '소득 기준(DSR)은 연 소득을 넣어야 계산돼요 — 지금은 담보·가격대 기준 최대예요' : '', own === 'none' && !a.own ? '무주택으로 가정' : ''].filter(Boolean).join(' · '), need: [noInc ? 'income' : '', a.price > 0 ? '' : 'price'].filter(Boolean),
      head: `${won(P.price)} 집이면 ${noInc ? '담보 기준으로 ' : ''}최대 ${won(Math.floor(r.L))}까지 빌릴 수 있어요`,
      nums: [{ k: noInc ? '담보·가격대 기준 최대' : '최대 대출', v: won(Math.floor(r.L)), s: `담보 비율 ${pct(r.ltv)} · ${GNAME[r.g]}` }, { k: '필요한 내 돈(집값 − 대출)', v: won(Math.ceil(r.cashNeed)), s: '취득세·중개보수는 따로예요' }, { k: '매달 갚을 돈', v: won(Math.round(r.pay)), s: `${r.term}년 원리금 균등 · 금리 연 ${r.c.rate}%${a.lrate > 0 ? '' : '(가정)'}` }],
      warn: [noInc ? '연 소득을 넣으면 소득 기준(DSR)까지 따져 정확한 한도를 알려 드려요.' : `소득 기준(DSR)도 따졌어요${+a.debt > 0 ? ` — 기존 대출 1년 원리금 ${won(+a.debt)} 반영` : ' — 다른 대출은 없다고 봤어요'}.`], src: ['fsc_dsr', 'loan'] };
  };
  Q.budget = (a, E) => {
    /* 현금을 전부(또는 그보다 많이) 남기겠다고 하면 쓸 돈 0원 — 최대 집값을 만들어 보여 주지 않고 두 값을 다시 확인해요(engine #174 PR #245) */
    if (a.keep > 0 && a.cashAll > 0 && !(a.cash > 0)) {
      const over = a.keep > a.cashAll;
      return { ex: '', need: [],
        head: over ? `남겨 둘 돈 ${won(+a.keep)}이 현금 ${won(+a.cashAll)}보다 많아요 — 두 금액을 한 번 더 확인해 주세요` : `현금 ${won(+a.cashAll)}을 모두 남기면 집 사는 데 쓸 돈이 없어요(쓸 돈 0원)`,
        nums: [{ k: '쓸 돈', v: '0원', s: `현금 ${won(+a.cashAll)} − 남겨 둘 돈 ${won(+a.keep)}` }],
        warn: ['집을 사려면 계약금·취득세·중개보수만큼은 내 돈이 있어야 해요. 남겨 둘 돈을 줄이거나 현금 금액을 고쳐 주시면 그 기준으로 다시 계산해요.'], src: ['fsc_dsr', 'loan'] };
    }
    if (!(a.cash > 0)) { const P = priceOrExample(a, E); return P ? Q.loanLimit(a, E) : null; }
    const noInc = !(a.income > 0), B = budgetCalc(Object.assign({}, a, { own: a.own || 'none', income: noInc ? 1e7 : a.income }), E, +a.cash);
    if (!B.P) return null;
    const TG = tgtOf(a, E, B);
    return { ex: [noInc ? '연 소득을 넣기 전이라 소득 기준(DSR)을 빼고 계산한 최대예요' : '', a.region ? '' : '지역을 고르기 전이라 수도권 비규제지역 기준이에요', a.own ? '' : '무주택으로 가정'].filter(Boolean).join(' · '), need: [noInc ? 'income' : '', a.region ? '' : 'region'].filter(Boolean),
      head: TG ? TG.head : `${cashLbl(a)}이면 ${dbalWarn(a) ? '기존 대출 반영 전 ' : ''}${noInc ? '대출 규칙상 ' : ''}최대 ${won(B.P)}짜리 집까지 볼 수 있어요`,
      nums: (TG ? TG.nums : []).concat([{ k: '최대 집값', v: won(B.P), s: '가진 돈 + 대출 − 취득세·중개보수·기타 비용' }, { k: '그때 대출', v: won(Math.floor(B.n.loan.L)), s: `담보 비율 ${pct(B.c.ltv)} · ${GNAME[B.g]}` }]),
      warn: [dbalWarn(a), noInc ? '연 소득을 넣으면 매달 갚을 수 있는 범위(DSR)까지 따져 다시 계산해 드려요.' : '지역·주택 수를 넣으면 대출 규칙을 맞춰 다시 계산해 드려요.'].filter(Boolean), src: ['fsc_dsr', 'loan'] };
  };
  Q.buyWhen = (a, E) => {
    const base = Q.budget(a, E) || null, ref = [];
    const g = a.region && E.IX && E.IX.sgg && E.IX.sgg[a.region.code];
    if (g && Array.isArray(g.s) && g.s.length >= 13) { const s0 = g.s, last = s0[s0.length - 1], y1 = s0[s0.length - 13]; if (y1 > 0) ref.push({ k: `${a.region.name} 아파트 3.3㎡당 가격 1년 변화`, v: (last >= y1 ? '+' : '') + pct(last / y1 - 1, 1), s: `3.3㎡당 ${won(y1)} → ${won(last)}(실거래 중간값)` }); if (g.r && g.r.jr) ref.push({ k: '전세가율', v: `${g.r.jr}%`, s: '구 전체 매매 대비 전세' }); }
    if (a.facts && a.facts.price) ref.push({ k: `${a.facts.apt} ${a.facts.band} 최근 시세`, v: won(a.facts.price), s: '국토교통부 실거래 기준' });
    if (a.facts && a.facts.fv != null) ref.push({ k: '미래가치 점수(참고)', v: `${a.facts.fv}점`, s: `${a.facts.fvBase} 중 순위${a.facts.track ? ` · 과거 성적 ${a.facts.track.n}번 중 ${a.facts.track.hit}번 맞음` : ''}` });
    if (E.tempRef) ref.unshift(E.tempRef);
    if (!base && !ref.length) return null;
    const ex = regionExample(E, a.region);
    return Object.assign({ head: ref.length ? `${a.region ? a.region.name : a.facts.apt} 최근 흐름부터 보여 드릴게요` : base.head, nums: [], warn: ['언제가 바닥인지는 아무도 확정할 수 없어요. 지난 실거래 흐름이고, 앞으로의 가격을 약속하지 않아요.'], src: ['molit_rt', 'loan'], need: ['cash', 'income'] },
      base ? { head: base.head, nums: base.nums, ex: base.ex, need: base.need } : (ex ? { nums: [{ k: '예시: 전용 84㎡', v: won(ex.price), s: ex.txt }], ex: '예시 집값은 공개 실거래 중간값으로 만든 값이에요' } : {}), { ref });
  };
  Q.specialLoan = (a, E) => {
    if (!(a.income > 0)) return null;
    const P = priceOrExample(a, E), list = E.L.policyLoans({ price: P ? P.price : 1, g: groupOf(E, a.region && a.region.code), own: a.own === 'first' ? 'first' : (a.own || 'none'), income: +a.income, kids: +a.kids || 0, newly: a.newly === 'y', baby: a.baby === 'y', dual: a.dual === 'y', small: true });
    return { ex: P && P.ex ? P.ex : '집값을 넣기 전이라 소득 조건만 먼저 봤어요', need: ['price', 'own'],
      head: `연 소득 ${won(+a.income)}${a.newly === 'y' ? ' 신혼' : ''}이면 소득 조건이 맞는 정책 대출은 ${list.filter(x => x.conds.some(c => /소득/.test(c.t) && c.ok)).map(x => x.name).join(' · ') || '없어요'}`,
      nums: list.map(x => { const c = x.conds.find(c => /소득/.test(c.t)); return { k: x.name, v: c && c.ok ? '소득 조건 맞음' : '소득 조건 안 맞음', s: c ? c.t : '' }; }),
      warn: ['집값·주택 수·전용면적·순자산 조건까지 넣으면 예상 한도를 계산해 드려요.'], src: ['nhuf', 'hf'] };
  };
  Q.jeonseRenew = (a, E) => {
    if (!a.endMonth) return null;
    const first = a.endMonth + '-01', last = isoOf(Date.UTC(+a.endMonth.slice(0, 4), +a.endMonth.slice(5, 7), 0));
    const from = addM(first, -6), to = addM(last, -2), t = E.today;
    return { ex: `만기 날짜를 모르셔서 ${+a.endMonth.slice(0, 4)}년 ${+a.endMonth.slice(5)}월 1일~말일 만기로 계산했어요`, need: ['end'],
      head: `${+a.endMonth.slice(5)}월 만기면 계약갱신은 ${ko(from)} ~ ${ko(to)} 사이에 요구해요`,
      nums: [{ k: '요구할 수 있는 기간', v: `${ko(from)} ~ ${ko(to)}`, s: t < from ? `${diffD(t, from)}일 뒤부터` : t <= to ? '지금 요구할 수 있어요' : '기간이 지났어요' }, a.dep > 0 ? { k: '올릴 수 있는 최대', v: won(Math.floor(a.dep * 0.05)), s: '보증금의 5%' } : { k: '올릴 수 있는 최대', v: '보증금의 5%', s: '주택임대차보호법 제7조' }],
      warn: ['만기일을 넣으면 정확한 마감일과 알림까지 맞춰 드려요.'], src: ['renew', 'lh7'] };
  };
  Q.buyCost = (a, E) => (a.price > 0 && !a.own) ? Object.assign(S.buyCost(Object.assign({}, a, { own: 'none' }), E), { ex: '보유 주택 수를 모르셔서 무주택 예시로 계산했어요', need: ['own'] }) : null;
  Q.giftWhen = (a, E) => (a.value > 0 && !a.rel) ? Object.assign(S.giftWhen(Object.assign({}, a, { rel: 'child' }), E), { ex: '받는 분을 모르셔서 성년 자녀 예시로 계산했어요', need: ['rel'] }) : null;
  Q.acqTax = (a, E) => {
    if (a.price > 0 && !a.houses) return Object.assign(S.acqTax(Object.assign({}, a, { houses: '1' }), E), { ex: '주택 수를 모르셔서 1주택 예시로 계산했어요', need: ['houses'] });
    /* 산 뒤 2·3주택인데 지역을 모르면: 조정대상지역·아님 두 금액을 나란히 보여 주고 지역을 물어요(정확성 전수 검증 12/10 — 예전에는 비조정으로 짐작해 하나만) */
    if (a.price > 0 && ['2', '3'].indexOf(String(a.houses)) >= 0 && !(a.region && a.region.code)) {
      const f = adj0 => E.T.acqTax({ price: +a.price * 1e4, houses: +a.houses, adj: adj0, over85: a.over85 === 'y' }), y = f(true), n0 = f(false);
      return { head: `취득세(지방교육세 포함)는 조정대상지역이면 ${wonW(y.total)}, 아니면 ${wonW(n0.total)}예요`,
        nums: [{ k: '조정대상지역', v: wonW(y.total), s: y.why }, { k: '조정대상지역 아님', v: wonW(n0.total), s: n0.why }],
        ex: '어느 지역인지 알려 주시면 하나로 정해 드려요.', warn: ['잔금일부터 60일 안에 신고·납부해야 해요.'], note: `집값 ${won(+a.price)} · 산 뒤 ${+a.houses}주택 · 지역 미선택`, src: ['acq11', 'acq13_2', 'acq'], need: ['region'] };
    }
    return null;
  };
  Q.propTax = (a, E) => (a.pub > 0 && !a.one) ? Object.assign(S.propTax(Object.assign({}, a, { one: 'y' }), E), { ex: '1세대 1주택으로 가정한 예시예요', need: ['one'] }) : null;
  Q.brokerFee = (a, E) => {
    if (!(a.amt > 0) || a.deal) return null;
    const sl = brokerFee('sale', +a.amt, 0, E), l = brokerFee('lease', +a.amt, 0, E);
    return { ex: '매매인지 전세인지 몰라서 둘 다 보여 드려요', need: ['deal'], head: `${won(+a.amt)} 거래면 중개보수는 최대 매매 ${won(sl.fee)} · 전세 ${won(l.fee)}예요(부가세 10% 포함)`,
      nums: [{ k: '매매', v: won(sl.fee), s: `상한 ${pct(sl.rate, 1)}${sl.cap ? ` · 한도 ${won(sl.cap)}(부가세 전)` : ''}` }, { k: '전세', v: won(l.fee), s: `상한 ${pct(l.rate, 1)}${l.cap ? ` · 한도 ${won(l.cap)}(부가세 전)` : ''}` }], warn: [VAT_LINE, '상한 요율 안에서 중개사와 협의해 정해요.'], src: ['broker20', 'brokerSeoul'] };
  };
  Q.depositSafe = (a, E) => {
    if (!(a.dep > 0)) return null;
    const need = Math.ceil(+a.dep / (E.H.PRICE_PUB * E.H.RATIO));
    return { ex: '공시가격·시세를 넣기 전이라 기준만 먼저 계산했어요', need: ['htype', 'pub'], head: `보증금 ${won(+a.dep)}이면 보증보험 가입에 공시가격이 ${won(need)} 이상이어야 해요(빌라·단독 기준)`,
      nums: [{ k: '필요한 공시가격(빌라·단독)', v: `${won(need)} 이상`, s: `보증금 ÷ (공시가격 × ${Math.round(E.H.PRICE_PUB * 100)}% × ${Math.round(E.H.RATIO * 100)}%) — 선순위 채권이 없을 때` }, { k: '보증금 한도', v: `수도권 ${won(E.H.CAP.metro)} · 그 밖 ${won(E.H.CAP.other)}`, s: '주택도시보증공사 기준' }],
      warn: ['등기부등본의 근저당(선순위 채권)이 있으면 그만큼 더 높아야 해요.'], src: ['hug'] };
  };
  Q.contractCheck = (a, E) => {
    if (!(a.dep > 0) || a.szone) return null;
    return { ex: '지역을 모르셔서 네 지역 기준을 모두 보여 드려요', need: ['szone'], head: `보증금 ${won(+a.dep)}이 최우선변제를 받는 지역: ${Object.keys(SMALL).filter(k => a.dep <= SMALL[k][0]).map(k => SMALL[k][2].split('(')[0].split('·')[0]).join(', ') || '없어요'}`,
      nums: Object.keys(SMALL).map(k => ({ k: SMALL[k][2], v: a.dep <= SMALL[k][0] ? `대상 · ${won(SMALL[k][1])}까지` : '대상 아님', s: `보증금 ${won(SMALL[k][0])} 이하` })), warn: ['전입신고와 확정일자는 잔금 날 같은 날 하세요.'], src: ['lhd11', 'lh3'] };
  };
  Q.multiOrder = (a, E) => (a._houses >= 2 || /다주택|여러채/.test(a._raw || '')) && !(Array.isArray(a.mlist) && a.mlist.length >= 1) ? {   // 한 채라도 받은 뒤엔(거주 기간 되묻기·세 채 중 남은 집 포함, engine #168) 규칙 카드를 다시 보여 주지 않음(같은 내용 반복 금지 — houseAsk 가 받은 집 한 줄 + 다음 집 질문) ex: '집별 취득일·가격을 넣기 전이라 규칙만 먼저 보여 드려요', need: ['mlist'],
    head: '조정대상지역 집을 다주택 상태에서 팔면 양도세가 무거워져요 — 파는 순서가 세금을 바꿔요',
    nums: [{ k: '2주택 중과', v: '기본세율 + 20%p', s: '조정대상지역 주택 · 장기보유특별공제 없음' }, { k: '3주택 이상 중과', v: '기본세율 + 30%p', s: '2022.5.10~2026.5.9 한시 배제는 끝났어요' }, { k: '마지막 한 채', v: '1세대 1주택 비과세 가능', s: '보유·거주 2년 · 12억 원 넘는 부분만 과세' }],
    warn: ['집마다 취득일·산 값·지금 시세를 넣으면 순서별 세금 비교표를 만들어 드려요.'], src: ['cgt104', 'cgt_law'] } : null;

  /** 금액 뒤 조사 다듬기('3억 원로' → '3억 원으로', '원예요' → '원이에요') — 카드 글자 전체 */
  const JOSA = s0 => String(s0).replace(/원예요/g, '원이에요').replace(/원로(?=[\s,.)]|$)/g, '원으로').replace(/원가 /g, '원이 ').replace(/원는 /g, '원은 ').replace(/원를 /g, '원을 ');
  function polish(c) { if (!c || typeof c !== 'object') return c; ['head', 'ex', 'note'].forEach(k => { if (typeof c[k] === 'string') c[k] = JOSA(c[k]); }); ['nums', 'ref'].forEach(k => (c[k] || []).forEach(n => { n.v = JOSA(n.v); if (n.s) n.s = JOSA(n.s); })); if (c.warn) c.warn = c.warn.map(JOSA); return c; }
  /** 즉답 카드: {card, exact} · 못 만들면 null */
  /** 카드 기준일 한 줄(세금·대출은 규칙 기준일, 그 밖은 계산한 날) — 대화 카드에 출처와 함께 보여 줘요(300문항 채점 12/5) */
  function asOfFor(sc, E) {
    if (sc.cat === 'tax' && E.T && E.T.AS_OF) return `세법 기준일 ${ko(E.T.AS_OF)}`;
    if (sc.cat === 'loan' && E.L && E.L.R && E.L.R.ASOF) return `대출 규칙 기준일 ${ko(E.L.R.ASOF)}`;
    return E.today ? `${ko(E.today)} 기준 계산` : '';
  }
  function quick(sc, a, E) {
    E = Object.assign({ today: todayKst() }, E || {});
    const r = solve(sc, a, E);
    if (r && !r.need && !r.err) { const c = polish(r); if (!c.asOf) c.asOf = asOfFor(sc, E); return { card: c, exact: true }; }
    const f = Q[sc.solve];
    if (!f) return r && r.need ? { need: r.need } : null;
    if (r && r.need && r.need.some(k => k === 'small')) return { need: r.need };   // 결과를 바꾸는 질문(빌라 면적)은 예시 카드 없이 먼저 물어요
    try { const c = f(a || {}, E); if (c) { c.id = sc.id; c.src = c.src || sc.src; const pc = polish(c); if (!pc.asOf) pc.asOf = asOfFor(sc, E); return { card: pc, exact: false, need: c.need || (r && r.need) || [] }; } } catch (e) {}
    return r && r.need ? { need: r.need } : null;
  }
  /** 해법 카드 계산: id → 카드 또는 {need:[칸]} · E 에 엔진·자료가 없으면 {err} */
  function solve(sc, a, E) {
    const f = S[sc.solve]; if (!f) return { err: 'nosolver' };
    E = Object.assign({ today: todayKst() }, E || {});
    try { const r = f(a || {}, E); if (r && !r.need) { r.id = sc.id; r.src = r.src || sc.src || []; polish(r); } return r; }
    catch (e) { return { err: String(e && e.message || e) }; }
  }


  /* ---------- AI 상담(대화창 해석기) — 서버 guideAI 와 주고받는 값 다듬기 ----------
     AI 는 고민 종류·문장 속 값·되물을 질문만 돌려주고, 숫자는 늘 이 파일의 계산(quick/solve)에서만 나와요.
     아래 aiMask·aiNoNum 은 서버 tools/agent-backend.gs 와 글자까지 같은 규칙(tools/guide-ai-test.js 가 같은 예문으로 확인). */
  const AI_UNIT = '(?![\\d.]*\\s*(억|만|천|년|개월|달|평|%|채|점|명|층|분|㎡|번째|순위))';
  function aiMask(text, n) {
    const t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, n || 1000);
    return t.replace(/https?:\/\/\S+/gi, '[링크]')
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[메일]')
      .replace(/\d{6}\s*-\s*[1-8]\d{6}/g, '[주민번호]')
      .replace(/(01[016789]|0\d{1,2})[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[전화]')
      .replace(/\d{10,}/g, '[번호]')
      .replace(new RegExp('([가-힣]{2,}(로|길))\\s*\\d+(-\\d+)?(번길\\s*\\d+(-\\d+)?)?' + AI_UNIT, 'g'), (m, a, b) => /으로$/.test(a) ? m : b + ' ○')
      .replace(/\d+\s*-\s*\d+\s*번지/g, '○번지')
      .replace(new RegExp('([가-힣](동|리|가))\\s*\\d+\\s*-\\s*\\d+' + AI_UNIT, 'g'), '$1 ○번지')
      .replace(/\d+\s*번지/g, '○번지')
      .replace(/\d+\s*동\s*\d+\s*호/g, '○동 ○호')
      .replace(/\d{3,4}\s*호(?!선)/g, '○호')
      .replace(/(제\s*이름은|이름은|성함은)\s*[가-힣]{2,4}/g, '$1 ○○')
      .trim();
  }
  /** AI 안내 문장에서 숫자·금액·비율이 들어간 문장을 통째로 빼요. 투자 권유 말이 있는 문장도 뺌(화면 guide-core aiNoNum 과 같은 규칙) */
  const AI_NUM_RX = /[0-9０-９]|억|천만|만\s*원|퍼센트|%|프로(?![그젝필])|[일이삼사오육칠팔구십백천](억|만\s*원|개월|퍼센트|평)/;
  const AI_BAD_RX = /(사세요|파세요|사셔야|파셔야|매수하세요|매도하세요|추천\s*(단지|드려|해\s*드)|무조건|오를\s*거|떨어질\s*거|오릅니다|내립니다|확실히\s*올|반드시\s*올)/;
  function aiNoNum(s, lim) {
    const parts = String(s == null ? '' : s).replace(/\s+/g, ' ').trim().replace(/([.!?。…]|요|다)\s+/g, '$1\u0001').split('\u0001');
    return parts.filter(p => p && !AI_NUM_RX.test(p) && !AI_BAD_RX.test(p)).join(' ').replace(/[<>]/g, '').slice(0, lim || 160).trim();
  }
  const AI_KNOWN_SKIP = { danji: 1, houses: 1 };
  /** 서버로 보낼 것: 최근 대화(가린 뒤), 지금 고민·물은 칸, 이미 아는 칸 이름(값은 보내지 않음), 새 문장(가린 뒤) */
  function aiReq(st, log, text, D) {
    const known = [];
    if (st && st.a) Object.keys(st.a).forEach(k => { if (k[0] !== '_' && st.a[k] != null && st.a[k] !== '' && D.q[k] && !AI_KNOWN_SKIP[D.q[k].type]) known.push(k); });
    const turns = (log || []).filter(m => m && m.t && !m.card && !m.typing).slice(-6).map(m => ({ r: m.who === 'me' ? 'u' : 'b', t: aiMask(m.t, 200) }));
    return { cur: st && st.id && !st.done ? st.id : '', asked: st && st.asked && !st.asked.nf ? st.asked.key : '', known, turns, text: aiMask(text, 1000) };
  }
  /** AI 가 준 칸 값 하나를 그 사람이 '이번 문장'에 쓴 값인지 확인해 화면 값으로 · 못 믿으면 undefined */
  function aiSlot(k, v, q, text, ctx) {
    if (!q || v == null || v === '' || AI_KNOWN_SKIP[q.type]) return undefined;
    const t = String(text || ''), flat = t.replace(/\s/g, ''), digits = (t.match(/\d+/g) || []);
    if (q.type === 'money') {
      const n = Math.round(+v); if (!(n > 0 && n < 10000000)) return undefined;
      const ex = extract(t, ctx), seen = moneys(t).map(m => m.v).concat(Object.keys(ex.money || {}).map(r => ex.money[r]));
      return seen.indexOf(n) >= 0 ? n : undefined;
    }
    if (q.type === 'num') { const n = Math.round(+v); return isFinite(n) && n >= 0 && n <= 999 && (digits.indexOf(String(n)) >= 0 || (n === 0 && /(없|0)/.test(flat))) ? n : undefined; }
    if (q.type === 'date') {
      const s = String(v), ex = extract(t, ctx);
      const y0 = +String((ctx && ctx.today) || todayKst()).slice(0, 4), y = +s.slice(0, 4);
      const yOk = digits.some(d => +d === y || (d.length === 2 && 2000 + +d === y)) || (/내년/.test(flat) ? y === y0 + 1 : /(올해|올\s*해)/.test(flat) ? y === y0 : !digits.some(d => /^20\d\d$/.test(d)) && (y === y0 || y === y0 + 1));
      if (okDate(s)) return ex.date === s || (yOk && digits.some(d => +d === +s.slice(5, 7)) && digits.some(d => +d === +s.slice(8, 10))) ? s : undefined;
      if (/^20\d\d-(0[1-9]|1[0-2])$/.test(s) && k === 'end') return ex.endMonth === s ? { endMonth: s } : undefined;
      return undefined;
    }
    if (q.type === 'yesno' || q.type === 'yesno3') return v === 'y' || v === 'n' ? v : (q.type === 'yesno3' && v === '?' ? '?' : undefined);
    if (q.type === 'choice') return (q.opts || []).some(o => String(o[0]) === String(v)) ? (/^\d+$/.test(String(v)) && typeof (q.opts.find(o => String(o[0]) === String(v)) || [])[0] === 'number' ? +v : String(v)) : undefined;
    if (q.type === 'region') {
      const r = extract(String(v), ctx).region; if (!r) return undefined;
      const last = r.name.split(' ').pop(), bare = last.replace(/(구|시|군)$/, '');
      return flat.indexOf(bare.length >= 2 ? bare : last) >= 0 ? r : undefined;
    }
    if (q.type === 'sido') { const sd = ((ctx && ctx.sido) || []).find(s => s.name === v || s.short === v); return sd && (flat.indexOf(sd.short) >= 0 || flat.indexOf(sd.name) >= 0) ? sd.name : undefined; }
    return undefined;
  }
  /** 서버 답 r → 무엇을 할지. {kind:'off'|'ask'|'start'|'fill'|'none', id, a(믿을 수 있는 칸 값만), say, ask, quick}
      규칙 엔진이 이미 아는 값(st.a)은 AI 값으로 덮지 않아요. */
  function aiPlan(r, st, D, ctx, text) {
    if (!r || typeof r !== 'object') return { kind: 'none' };
    const say = r.say ? aiNoNum(r.say, 160) : '', ask = r.ask ? aiNoNum(r.ask, 120) : '';
    /* 되물을 때 이유 한 줄(서버 v87 규칙 — why 칸). 없으면 일반 설명 */
    const why0 = r.why ? aiNoNum(String(r.why).replace(/^\s*이걸\s*여쭤보는\s*이유\s*[:：]?\s*/, ''), 120) : '', why = WHY + (why0 || '말씀하신 내용에 따라 맞는 계산이 달라져서 정확히 맞추려고 여쭤봐요');
    const quick = (Array.isArray(r.quick) ? r.quick : []).map(x => String(x || '').trim()).filter(x => x && x.length <= 24 && !AI_NUM_RX.test(x) && !AI_BAD_RX.test(x)).slice(0, 6);
    if (r.offTopic === true) return { kind: 'off', say };
    const sc = D.sc.find(x => x.id === r.scenario) || null, cur = st && st.id && !st.done ? D.sc.find(x => x.id === st.id) : null, target = sc || cur;
    const a = {};
    if (target && r.slots && typeof r.slots === 'object') Object.keys(r.slots).forEach(k => {
      if ((target.ask || []).indexOf(k) < 0 || !D.q[k]) return;
      if (cur && target === cur && st.a && st.a[k] != null && st.a[k] !== '') return;
      const v = aiSlot(k, r.slots[k], D.q[k], text, ctx);
      if (v && typeof v === 'object' && v.endMonth) a.endMonth = v.endMonth; else if (v !== undefined) a[k] = v;
    });
    if (sc && (!cur || sc.id !== cur.id)) return { kind: 'start', id: sc.id, a, say, ask, quick };
    if (cur && Object.keys(a).length) return { kind: 'fill', id: cur.id, a, say };
    if (ask && quick.length >= 2) return { kind: 'ask', say, ask, quick, why };
    if (ask) return { kind: 'ask', say, ask, quick: [], why };
    return { kind: 'none', say };
  }

  /* ---------- 계산 고민이 아닌 안내·틀린 전제 바로잡기(정해진 사실만 — 숫자는 법·공식 기준과 사용자가 적은 금액뿐) ----------
     내 비서 300문항 채점(12/5): 개념 질문(전세 계약 전 확인·보증보험·확정일자·갱신 5%·스트레스 DSR·상속세·이월과세·조합원 지위·토지거래허가·농지·특별공급)과
     틀린 전제('종부세 폐지됐죠?')를 규칙 경로가 숫자 칸부터 묻거나 바로잡지 못했음. 사실은 모두 이 파일·세금·대출·HUG 규칙표와 같은 출처(scenarios.json src).
     topic: { id, sc(같은 고민 — 계산해 보기 단추), when(f 띄어쓰기 없앤 글, t, M 금액들), make → 카드 } · 먼저 맞는 하나만 */
  /* 부동산 종류 말 → 공용 함수 종류 키(tax-engine HOUSE_KINDS·OTHER_KINDS). 주택이면 null(주택 경로가 처리) */
  /* 일반 지식 안내 2차(kb_*) 도움 함수 — 금액 앞 낱말로 어떤 돈인지 고름(예: '보증금 1억' → 보증금) */
  const KB_LAB = (M, t, re) => (M || []).find(x => re.test(String(t).slice(Math.max(0, (x.i || 0) - 8), x.i || 0))) || null;
  /** 상가·오피스텔 임대수익률 — 식·취득세 4.6%(지방세법 제11조 제1항 제7호 나목)·대출 포함 식, 매입가·보증금·월세를 말하면 계산 */
  function KB_YIELD(f, t, M, kind) {
    const offi = kind === 'offi', nm = offi ? '오피스텔' : '상가';
    const price = KB_LAB(M, t, /(매입|매매|매가|가격|분양가|구입|살때|사는|매입가|시세)\S{0,3}\s*$/), dep = KB_LAB(M, t, /보증금\S{0,3}\s*$/), rent = KB_LAB(M, t, /(월세|임대료|월\s*임대료|차임)\S{0,3}\s*$/), loan = KB_LAB(M, t, /(대출|융자)\S{0,3}\s*$/);
    const rm = /(?:금리|이자|이율)\D{0,4}(\d+(?:\.\d+)?)\s*%/.exec(t), rate = rm ? +rm[1] : null;
    const ex0 = offi ? { p: 20000, d: 1000, r: 80 } : { p: 100000, d: 10000, r: 400 };
    const y = (p, d, r, l, ir) => { const acq = p * 0.046, eq = p - d - (l || 0) + acq; return eq > 0 ? Math.round(((r * 12) - (l && ir ? l * ir / 100 : 0)) / eq * 1000) / 10 : null; };
    const nums = [{ k: '기본 식', v: '연 임대료(월세 × 12) ÷ (매입가 − 보증금 + 취득비용) × 100', s: '실제로 내 돈이 들어간 만큼에 대한 수익률' },
      { k: '대출을 끼면', v: '(연 임대료 − 1년 대출 이자) ÷ (매입가 − 보증금 − 대출 + 취득비용) × 100', s: '금리가 수익률보다 낮으면 대출이 수익률을 올리고, 높으면 깎아요' },
      { k: '취득비용', v: '취득세 등 4.6% + 중개보수 + 법무비', s: `취득세 4% + 농어촌특별세 0.2% + 지방교육세 0.4%(지방세법 제11조) · 중개보수 ${offi ? '주거용 오피스텔 0.4~0.5%, 그 밖 0.9% 이내' : '0.9% 이내 협의'}(공인중개사법 시행규칙 제20조)` },
      { k: `예시(가정 숫자)`, v: `매입 ${won(ex0.p)} · 보증금 ${won(ex0.d)} · 월세 ${won(ex0.r)} → 약 ${y(ex0.p, ex0.d, ex0.r)}%`, s: `연 ${won(ex0.r * 12)} ÷ (${won(ex0.p)} − ${won(ex0.d)} + 취득세 등 ${won(Math.round(ex0.p * 0.046))}) — 중개보수·법무비 제외` }];
    if (offi) nums.push({ k: '주택 수', v: '주거용이면 2020.8.12 이후 산 것부터 취득세 주택 수에 들어가요', s: '지방세법 시행령 제28조의4(주택분 재산세 내는 오피스텔) · 양도세·종부세도 실제 주거로 쓰면 주택으로 봐요' });
    else nums.push({ k: '빠뜨리기 쉬운 것', v: '공실 기간·관리비·재산세·수선비 · 월세에 붙는 부가가치세 10%는 수입이 아님(세무서에 냄)', s: '실제 순수익률은 이것들을 빼고 계산' });
    let head = `${nm} 임대수익률은 연 임대료 ÷ (매입가 − 보증금 + 취득비용)으로 계산해요 — ${nm} 취득세 등은 4.6%라 취득비용에 꼭 넣어요`;
    if (price && dep && rent && price.v > dep.v) {
      const a = y(price.v, dep.v, rent.v);
      nums.unshift({ k: '말씀하신 값 — 수익률', v: `약 ${a}%`, s: `연 ${won(rent.v * 12)} ÷ (${won(price.v)} − ${won(dep.v)} + 취득세 등 ${won(Math.round(price.v * 0.046))}) · 중개보수·법무비 제외` });
      head = `매입 ${won(price.v)} · 보증금 ${won(dep.v)} · 월세 ${won(rent.v)}이면 수익률은 약 ${a}%예요(취득세 등 4.6% 포함, 중개보수·법무비 제외)`;
      if (loan && rate && loan.v < price.v - dep.v) { const b = y(price.v, dep.v, rent.v, loan.v, rate); nums.splice(1, 0, { k: '말씀하신 값 — 대출 포함 수익률', v: `약 ${b}%`, s: `(연 ${won(rent.v * 12)} − 이자 ${won(Math.round(loan.v * rate / 100))}) ÷ 내 돈 ${won(Math.round(price.v - dep.v - loan.v + price.v * 0.046))}` }); head += ` · 대출 ${won(loan.v)}(연 ${rate}%)을 끼면 약 ${b}%`; }
    }
    return { head, nums: nums.slice(0, 7),
      ex: `매입가·보증금·월세(대출이 있으면 금액·금리)를 알려 주시면 이 ${nm}의 수익률을 계산해 드려요. 같은 지역 ${nm} 실거래와 비교하면 적정 가격인지도 볼 수 있어요.`,
      src: ['acq11', 'broker20', offi ? 'acq_offi' : { nm: '서울특별시 세목별 안내 — 취득세(주택 외 유상취득 4%)', url: 'https://news.seoul.go.kr/gov/archives/200082' }],
      asOf: '2026년 12월 16일 국가법령정보센터 확인 · 수익률 식은 업계 공통 계산식' };
  }
  const KIND_OF = f => /(농지|전답|과수원|논밭|(?:^|[^가-힣])(?:논|밭)(?:\d|을|이|에|땅|$))/.test(f) ? 'farmland'
    : /(꼬마빌딩|빌딩|통건물|건물)/.test(f) ? 'building' : /(상가|점포|가게|근생|근린생활|사무실|지식산업센터|공장|창고)/.test(f) ? 'comm'
    : /(토지|땅|임야|나대지|잡종지|(?:^|[^가-힣])대지(?!지분))/.test(f) ? 'land' : /오피스텔/.test(f) ? 'offi' : null;
  const TAXE = () => root.JDJ_TAX || (typeof require === 'function' ? require('../tax/tax-engine.js') : null);
  const RENTC = () => root.JDJ_RENT || (typeof require === 'function' ? require('./rent-core.js') : null);
  const KNAME = { farmland: '농지', land: '땅', building: '건물', comm: '상가', offi: '오피스텔', apt: '아파트' };
  function kindAcqCard(kind, M, o) {
    const p = M.length ? M[0].v : 0, T = TAXE(), r = p && T && T.acqTaxKind ? T.acqTaxKind(Object.assign({ kind, price: p * 1e4 }, o)) : null;
    const nm = o.corp ? '법인 주택' : KNAME[kind] + '(주택 아님)';
    const rateTxt = r ? pct(r.rate + r.eduRate + r.farmRate, 1) : o.corp ? '12.4%(85㎡ 초과 13.4%)' : kind === 'farmland' ? '3.4%' : '4.6%';
    const nums = r ? [{ k: '취득세', v: wonW(r.acq), s: pct(r.rate, 1) }, { k: '지방교육세', v: wonW(r.edu), s: pct(r.eduRate, 1) }, { k: '농어촌특별세', v: wonW(r.farm), s: r.farmRate ? pct(r.farmRate, 1) : '전용 85㎡ 이하 없음' }]
      : o.corp ? [{ k: '취득세', v: '12%' }, { k: '지방교육세', v: '0.4%' }, { k: '농어촌특별세', v: '85㎡ 초과 1.0%' }] : [{ k: '취득세', v: kind === 'farmland' ? '3%' : '4%' }, { k: '지방교육세', v: kind === 'farmland' ? '0.2%' : '0.4%' }, { k: '농어촌특별세', v: '0.2%' }];
    return { head: p ? `${nm} ${won(p)}을 사면 취득세 등 ${r ? wonW(r.total) : '약 ' + rateTxt}이에요(${rateTxt})` : `${nm}을 사면 취득세 등 ${rateTxt}예요`, nums,
      ex: ((r && r.notes) || []).join(' ') + ' 정확한 세액은 구청 세무과·세무사에게 확인하세요.', src: o.corp ? ['acq13_2', 'acq11'] : ['acq11'] };
  }
  /** 보유 햇수: 'N년 보유·N년 전·N년 동안·N년째' 또는 '2016년에 사서' → 만 N년(모르면 null) */
  function holdYears(t, today) {
    const m = /(\d{1,2})\s*년\s*(?:넘게\s*|이상\s*|가까이\s*|정도\s*)?(보유|전|동안|째|갖고|가지고|들고|됐|되었|넘)/.exec(t); if (m) return { y: +m[1], how: m[1] + '년' };
    const y = /(19[89]\d|20[0-2]\d)\s*년(?:\s*\d{1,2}\s*월)?\s*에?\s*(?:샀|사서|산|매입|매수|취득|구입)/.exec(t); if (y) { const n = +today.slice(0, 4) - +y[1]; return { y: n, how: y[1] + '년에 산 것', approx: true }; }
    return null;
  }
  function kindCgtCard(kind, f, t, M) {
    const T = TAXE(), today = todayKst(), H = holdYears(t, today), nm = KNAME[kind];
    const law = { head: `${nm}(주택 아님) 양도세는 주택과 달리 1주택 비과세가 없고, 보유 기간에 따라 세율이 달라요`, nums: [{ k: '1년 미만', v: '50%' }, { k: '1년 이상 2년 미만', v: '40%' }, { k: '2년 이상', v: '기본세율 6~45%' + (kind === 'land' || kind === 'farmland' ? ' (비사업용 토지 +10%p)' : '') }, { k: '장기보유특별공제', v: '3년 이상 연 2%, 15년 이상 30%' }] };
    if (!T || !T.cgtNonHouse || M.length < 2 || !H) return Object.assign(law, { ex: '산 값·판(팔) 값·보유 기간(예: 3억에 사서 10년 보유, 6억에 팔면)을 알려 주시면 바로 계산해 드려요. 지방소득세(양도세의 10%)가 따로 붙어요.', src: ['cgt104'] });
    /* 산 값·판 값은 말한 순서가 아니라 금액 뒤·앞 말로(Codex 검토 PR #78: '6억에 팔면 양도세? 3억에 샀어'를 6억에 사서 3억에 판 것으로 읽어 0원) */
    const roleOf = m => { const a = t.slice(m.i + m.s.length, m.i + m.s.length + 10), b = t.slice(Math.max(0, m.i - 8), m.i);
      if (/(산\s*값|매입\s*가|취득\s*가|구입\s*가|살\s*때)\s*(?:은|는|이|가|:)?\s*$/.test(b)) return 'acq';   // 앞 이름표가 먼저('매도가 6억 매입가 3억'의 6억 뒤 '매입'은 다음 금액 것)
      if (/(판\s*값|팔\s*값|매도\s*가|양도\s*가|팔\s*때)\s*(?:은|는|이|가|:)?\s*$/.test(b)) return 'sale';
      if (/^\s*(?:원\s*)?(?:에|으로|로)?\s*(?:사(?!\s*업)|샀|산(?!\s*값)|매입(?!\s*가)|취득(?!\s*[가세])|구입(?!\s*가)|주고)/.test(a)) return 'acq';
      if (/^\s*(?:원\s*)?(?:에|으로|로)?\s*(?:팔(?!\s*값)|판(?!\s*값)|매도(?!\s*가)|양도(?!\s*[가세])|처분|매각)/.test(a)) return 'sale';
      return null; };
    let mA = M.find(m => roleOf(m) === 'acq'), mS = M.find(m => roleOf(m) === 'sale' && m !== mA);
    if (mA && !mS) mS = M.find(m => m !== mA && !roleOf(m)) || null; else if (mS && !mA) mA = M.find(m => m !== mS && !roleOf(m)) || null;
    if (!mA || !mS) { mA = M[0]; mS = M[1]; }
    M = [mA, mS];
    const acqP = M[0].v * 1e4, saleP = M[1].v * 1e4, acqDate = T.addYears(today, -H.y);
    const run = nb => T.cgtNonHouse({ kind, acqDate, saleDate: today, acqPrice: acqP, salePrice: saleP, expenses: 0, nonBiz: nb });
    const nb = /비사업용/.test(f), r = run(nb), alt = (kind === 'land' || kind === 'farmland') && !nb && !/사업용/.test(f) ? run(true) : null;
    const nums = [{ k: '양도세 + 지방소득세', v: wonW(r.total), s: `양도세 ${wonW(r.tax)} · 지방소득세 ${wonW(r.local)}` }, { k: '차익', v: wonW(r.gain), s: `${won(M[0].v)}에 사서 ${won(M[1].v)}에 팜` },
      { k: '장기보유특별공제', v: r.ltdRate ? pct(r.ltdRate) : '없음', s: `보유 ${r.holdY}년` }, { k: '세율', v: r.kindRate || '-', s: '과세표준 ' + wonW(r.base) }];
    if (alt) nums.push({ k: '비사업용 토지라면', v: wonW(alt.total), s: '기본세율 + 10%p' });
    return { head: `${nm} ${won(M[0].v)}에 사서 ${H.how} 뒤 ${won(M[1].v)}에 팔면 양도세 등 ${wonW(r.total)}이에요`, nums,
      ex: `필요경비(취득세·중개보수·자본적 지출)는 빼지 않은 금액이라 넣으면 줄어요. ${H.approx ? '산 해만 알려 주셔서 만 ' + H.y + '년 보유로 봤어요. ' : ''}${(r.notes || []).join(' ')} 같은 해에 다른 부동산을 팔면 합산돼요. 세무사 확인을 권해요.`.replace(/\s+/g, ' ').trim(), src: ['cgt104'] };
  }
  function kindBrokerCard(kind, f, t, M) {
    const L0 = LOANC(), lease = /(보증금|월세|전세|임대|세놓|세주)/.test(f) && !/(매매|사고|팔고|매입|매도)/.test(f);
    const num = re => { const m = re.exec(t); if (!m) return null; const n = parseFloat(m[1].replace(/,/g, '')); return m[2] === '억' ? n * 10000 : m[2] === '천만' || m[2] === '천' ? n * 1000 : n; };
    /* '보증금 1억 5천만원'처럼 나눠 쓴 금액도 공용 금액 읽기(moneys)로 — 1억만 읽어 396만 원이 나오던 것(Codex 검토 PR #78). 단위 없는 '월세 300'은 만 원으로 */
    const near = kw => { const k = new RegExp(kw + '\\s*(?:은|는|이|가|:)?\\s*').exec(t); if (!k) return null; const e = k.index + k[0].length, m = M.find(x => x.i >= e && x.i - e <= 2); return m ? m.v : null; };
    const dep = lease ? (near('보증금') ?? num(/보증금\s*([\d,.]+)\s*(억|천만|천|만)?/) ?? (M[0] ? M[0].v : null)) : null, rent = lease ? (near('월세') ?? num(/월세\s*([\d,.]+)\s*(억|천만|천|만)?/) ?? 0) : 0;
    const amt = lease ? dep : M.length ? M[0].v : null, resOffi = kind === 'offi' && !/(업무용|사무실용)/.test(f);
    const rateTxt = resOffi ? (lease ? '0.4%' : '0.5%') : '0.9% 이내 협의';
    if (!L0 || !L0.brokerKind || amt == null) return { head: `${KNAME[kind]} 중개보수는 ${resOffi ? '주거용 오피스텔 상한 요율 ' + rateTxt : '거래금액의 ' + rateTxt}예요`, nums: [{ k: '주거용 오피스텔(85㎡ 이하·부엌·화장실)', v: '매매 0.5% · 임대차 0.4%' }, { k: '상가·건물·토지·업무용 오피스텔', v: '0.9% 이내 협의' }],
      ex: '거래금액(월세는 보증금 + 월세 × 100, 합이 5천만 원 미만이면 × 70)을 알려 주시면 계산해 드려요. 부가세 10%가 따로 붙을 수 있어요.', src: ['broker20'] };
    const b = L0.brokerKind(kind, lease ? 'lease' : 'sale', amt, rent, { offiRes: resOffi });
    return { head: `${KNAME[kind]} ${lease ? '임대차' : '매매'} 중개보수는 ${b.upTo ? '최대 ' : '최대 '}${won(b.fee)}이에요(부가세 10% 포함${b.upTo ? ', 0.9% 이내 협의' : ''})`,
      nums: [{ k: '중개보수(최대)', v: won(b.fee), s: '부가세 10% 포함' }, { k: '부가세 전', v: won(b.feeBase), s: `요율 ${pct(b.rate, 1)}${b.upTo ? ' 이내 협의' : ' 상한'}` }, { k: '거래 금액', v: won(b.base), s: lease ? `보증금 ${won(dep)}${rent ? ` + 월세 ${won(rent)} × ${b.base === dep + rent * 70 && rent ? 70 : 100}` : ''}` : '매매가' }],
      ex: b.note + ' 주택 면적이 절반 이상인 상가주택은 주택 요율을 써요.', src: ['broker20'] };
  }
  const nn = v => Math.round(v * 10) / 10;
  const INFO = [
    // 이전 화면 요청의 '돌아가'를 사망·상속으로 오해하지 않는다.
    { id: 'back_to_result', when: f => /^(?:다시)?(?:아까|방금|이전|원래|직전|앞|뒤|좀전)?(?:보던|봤던|본|봤어)?(?:검색결과|목록|결과|화면|지도|페이지|데|곳|처음|이전|뒤)?(?:으로|로)?(?:다시)?돌아가(?:줘|줘요|주세요|자|고싶어|고싶어요|려면|는법)?[.!?~]*$/.test(f),
      make: () => ({ head: '이전 결과는 대화에서 위로 올려 다시 볼 수 있어요', ex: '상세 화면을 열었다면 뒤로 가기를 눌러 주세요. 다시 찾을 때는 지역이나 단지 이름을 알려 주세요.' }) },
    /* ── 틀린 전제 ── */
    { id: 'fix_cgt1', sc: 'transfer_tax', when: f => /양도세|양도소득세/.test(f) && /(폐지|무조건0|무조건영|안내도|0원이죠|없어졌|없어진|완전면제)/.test(f) && !/중과/.test(f),
      make: () => ({ head: '1주택 양도세가 없어진 게 아니에요 — 요건을 채워야 비과세예요', nums: [{ k: '비과세 요건', v: '1세대 1주택 · 2년 보유(살 때 조정대상지역이면 2년 거주도)' }, { k: '12억 원 넘는 집', v: '12억 원을 넘는 비율만큼은 세금을 내요' }],
        ex: '2026년 12월 2일 국회를 통과한 개정(공포 전)도 비과세를 없애지 않았어요. 2028년부터 오래 산 기간 중심으로 공제가 바뀌어요. 산 때·가격·실제로 산 기간을 알려 주시면 바로 계산해 드려요.', src: ['cgt_law', 'cgt_reform'] }) },
    { id: 'fix_cgt_heavy', sc: 'transfer_tax', when: f => /중과/.test(f) && /(폐지|없어|영구)/.test(f),
      make: () => ({ head: '다주택 중과는 폐지가 아니라 2027·2028년만 한시로 줄어요', nums: [{ k: '2027년 양도', v: '2주택 +5%p · 3주택 이상 +10%p(2년 이상 보유)' }, { k: '2028년 양도', v: '2주택 +10%p · 3주택 이상 +15%p' }, { k: '2029년부터', v: '원래대로 +20%p · +30%p' }],
        ex: '조정대상지역 집을 팔 때 적용돼요(2026년 12월 2일 국회 통과·공포 전). 2026년 12월에 팔면 +20%p·+30%p예요.', src: ['cgt104', 'cgt_reform'] }) },
    { id: 'fix_ltd', sc: 'transfer_tax', when: f => /(장기보유|장특공|장기보유특별공제)/.test(f) && /(없어|폐지|사라)/.test(f),
      make: () => ({ head: '장기보유특별공제는 2027년이 아니라 2028년 양도분부터 바뀌어요', nums: [{ k: '2027년까지', v: '1주택 보유 연 4% + 거주 연 4%(최대 80%)' }, { k: '2028년', v: '보유 연 2% + 거주 연 6%, 공제 한도 20억 원' }, { k: '2029년부터', v: '보유 공제 없음 · 거주 연 8%, 한도 10억 원' }],
        ex: '없어지는 게 아니라 실제로 산 기간 중심으로 바뀌어요(2026년 12월 2일 국회 통과·공포 전).', src: ['cgt_reform'] }) },
    { id: 'fix_cpt', sc: 'prop_tax', when: f => /(종부세|종합부동산세)/.test(f) && /(폐지|없어진|없어졌|없어지|안내도|안내죠)/.test(f),
      make: () => ({ head: '종부세는 없어지지 않아요 — 2027년분부터 1주택 공제가 실제로 사는지에 따라 달라져요', nums: [{ k: '2026년분', v: '1세대 1주택 공시가격 12억 원까지 없음' }, { k: '2027년분부터', v: '실제로 살면 14억 원 · 안 살면 12억 원까지 없음' }],
        ex: '2026년 12월 2일 국회를 통과한 개정(공포 전)이에요. 공시가격이나 단지 이름·평형을 알려 주시면 올해분과 내년분을 나란히 계산해 드려요.', src: ['comp', 'comp_reform'] }) },
    { id: 'fix_reg', sc: 'loan_limit', when: f => /서울/.test(f) && (/(규제지역|규제)/.test(f) && /(아니죠|아니지|풀렸|해제)/.test(f) || /ltv70/i.test(f) && /(되죠|되지|맞죠)/.test(f)),
      make: () => { const LR = root.JDJ_LOAN_RULES || (typeof require === 'function' ? require('./loan-rules.js') : null), v = LR ? Math.round(LR.LTV.reg.none.v * 100) : 40;
        return { head: `서울은 지금도 규제지역이에요 — 무주택 담보 비율(LTV)은 ${v}%예요`, nums: [{ k: '서울', v: '25개 구 전역 투기과열지구·조정대상지역(2025.10.16부터)' }, { k: '담보 비율', v: `무주택·처분 조건 1주택 ${v}% · 생애 첫 집 70%` }, { k: '집값별 최대', v: '15억 원 이하 6억 · 25억 원 이하 4억 · 그 위 2억' }],
          ex: '대출 한도는 담보 비율·집값별 최대·연 소득(DSR) 중 가장 작은 값이에요. 집값과 연 소득을 알려 주시면 계산해 드려요.', src: ['policy_1015', 'loan'] }; } },
    { id: 'multi_loan', sc: 'loan_limit', when: f => /(두채|2채|2주택|세채|3채|다주택|집이두|집두)/.test(f) && /(주담대|대출)/.test(f) && /(더사|하나더|또사|추가)/.test(f),
      make: () => ({ head: '집이 2채 이상이면 서울 등 규제지역에서 집을 사는 주택담보대출은 받을 수 없어요', nums: [{ k: '규제지역(서울 전역 등)', v: '2주택 이상 담보 비율 0%(대출 금지)' }, { k: '규제지역 아닌 지방', v: '2주택 이상 담보 비율 60%' }],
        ex: '1주택자는 기존 집을 6개월 안에 판다는 약정을 하면 받을 수 있어요(규제지역 40%).', src: ['fsc_dsr', 'loan'] }) },
    /* ── 법령 숫자 안내(실제 AI 도구 rule_info 전용 — 12/16 내 비서 실제 AI 시험에서 일반 AI 보다 막연했던 일반 제도 질문 7가지) ──
       숫자마다 법 조항·공식 출처와 확인일(2026-12-16). 확신 없는 숫자는 넣지 않고, 일반 통념은 '참고'로 따로 표시. 계산은 사용자가 말한 숫자만(없으면 식만) */
    { id: 'kb_temp2', sc: 'temp2', tool: true, when: f => /일시적/.test(f) && /(2주택|두채|이주택|2채)/.test(f) && /(비과세|요건|조건|양도세|특례|자격)/.test(f) && !/(넘기|지나|못팔|기한넘|어기)/.test(f) && !/\d{4}년/.test(f),
      make: () => ({ head: '일시적 2주택 비과세는 예전 집을 산 지 1년 지나 새 집을 사고, 새 집을 산 날부터 3년 안(두 집 모두 조정대상지역이면 2년)에 예전 집을 팔면 받아요',
        nums: [{ k: '새 집을 사는 때', v: '예전 집을 산 날부터 1년 이상 지난 뒤', s: '소득세법 시행령 제155조 제1항' },
          { k: '예전 집을 팔 기한', v: '새 집을 산 날부터 3년 안', s: '소득세법 시행령 제155조 제1항' },
          { k: '두 집 모두 조정대상지역', v: '2년 안(2026.10.1 시행 — 2026.8.3까지 새 집을 샀거나 계약금을 낸 경우는 3년)', s: '대통령령 제36737호 · 정책브리핑 2026.9' },
          { k: '예전 집 요건', v: '1세대 1주택 비과세 요건 — 2년 이상 보유(살 때 조정대상지역이면 2년 이상 거주도)', s: '소득세법 시행령 제154조 제1항' },
          { k: '예전 집이 12억 원을 넘으면', v: '판 값 중 12억 원을 넘는 비율만큼은 차익에 세금', s: '소득세법 제89조 제1항 제3호 · 시행령 제160조' }],
        ex: '조건을 모두 채우면 예전 집을 1주택처럼 보고 양도세를 매기지 않아요(12억 원 넘는 부분은 과세). 기한은 잔금일(등기일이 먼저면 등기일) 기준으로 세요. 예전 집·새 집을 산 날과 판 값을 알려 주시면 마감일과 세금을 계산해 드려요.',
        src: ['cgt155', 'tmp26', 'cgt154', { nm: '소득세법 제89조(비과세 양도소득 — 고가주택 12억 원)', url: 'https://www.law.go.kr/법령/소득세법/제89조' }, { nm: '소득세법 시행령 제160조(고가주택에 대한 양도차익 등의 계산)', url: 'https://www.law.go.kr/법령/소득세법시행령/제160조' }, { nm: '대한민국 정책브리핑 — 조정대상지역 일시적 2주택 처분기한 3년→2년(2026.10.1 시행)', url: 'https://www.korea.kr/news/policyNewsView.do?newsId=148972943' }],
        asOf: '2026년 12월 16일 국가법령정보센터·정책브리핑 확인' }) },
    { id: 'kb_jratio', sc: 'deposit_safe', tool: true, when: (f, t, M) => /전세가율/.test(f) && /(몇|위험|안전|기준|적정|높|괜찮|깡통|넘|이상|이하)/.test(f) && M.length < 2,
      make: () => { const H = root.JDJ_HUG || (typeof require === 'function' ? (() => { try { return require('./hug-core.js'); } catch (e) { return null; } })() : null), c = H && H.CAP ? H.CAP : { metro: 70000, other: 50000 };
        return { head: '공식 기준은 전세보증보험(HUG) 가입선인 90%예요 — 보증금 + 먼저 잡힌 빚이 집값의 90%를 넘으면 보증보험에 들 수 없어요',
          nums: [{ k: 'HUG 가입 기준', v: '(보증금 + 선순위 빚) ≤ 주택가격 × 90%', s: 'HUG 전세보증금반환보증 상품개요' },
            { k: '먼저 잡힌 빚(선순위채권)', v: '주택가격의 60% 이내', s: 'HUG 상품개요' },
            { k: '빌라·단독 주택가격', v: '공시가격 × 140% — 공시가격으로 보면 126%까지', s: 'HUG 상품개요(아파트는 KB·한국부동산원 시세)' },
            { k: '보증금 한도', v: `수도권 ${won(c.metro)} · 그 밖 ${won(c.other)} 이하`, s: 'HUG 상품개요' },
            { k: '참고(공식 기준 아님)', v: '80%를 넘으면 집값이 조금만 내려도 돌려받기 어려울 수 있어 흔히 주의 신호로 봐요', s: '일반적인 판단 — 법·기관 기준 아님' }],
          ex: '전세가율은 (보증금 + 근저당 같은 먼저 잡힌 빚) ÷ 매매 시세로 보면 더 정확해요. 90%를 넘으면 보증보험이 안 돼 보증금을 지킬 장치가 크게 줄어요. 매매 시세(빌라는 공시가격)와 보증금을 알려 주시면 이 집 전세가율을 계산해 드려요.',
          src: ['hug'], asOf: '2026년 12월 16일 HUG 상품개요 확인' }; } },
    { id: 'kb_redev_share', sc: 'redev_stage', tool: true, when: f => /(재개발|재건축|정비사업|조합원)/.test(f) && /(분담금|비례율|권리가액|추가부담|감정가|종전자산)/.test(f) && !/(초과이익|재초환|환수|부담금(이|은|은얼마)?면제)/.test(f),
      make: (f, t, M) => {
        const ap = M.find(x => /(감정|종전|평가)\S{0,6}\s*$/.test(t.slice(Math.max(0, x.i - 8), x.i))), sp = M.find(x => x !== ap && /(분양가|분양\s*가격|분양)\S{0,4}\s*$/.test(t.slice(Math.max(0, x.i - 8), x.i)));
        const rm = /비례율\D{0,6}?(\d+(?:\.\d+)?)\s*%/.exec(t), r = rm ? +rm[1] / 100 : null;
        const nums = [{ k: '비례율', v: '(새 아파트·상가 전체 분양 수입 − 총사업비) ÷ 조합원 종전 자산 감정가 합계 × 100', s: '사업 수익성 — 관리처분계획에서 정해요' },
          { k: '권리가액', v: '내 종전 자산 감정가 × 비례율', s: '조합원으로서 인정받는 내 몫' },
          { k: '분담금', v: '조합원 분양가 − 권리가액', s: '마이너스면 그만큼 돌려받아요(환급)' }];
        let head = '재개발 분담금은 \'조합원 분양가 − 권리가액(내 감정가 × 비례율)\'로 계산해요';
        if (ap && r != null) { const right = ap.v * r; head = `감정가 ${won(ap.v)} × 비례율 ${Math.round(r * 1000) / 10}% = 권리가액 ${won(Math.round(right))}이에요 — 분담금은 조합원 분양가에서 이 금액을 빼요`; nums.push({ k: '말씀하신 값 — 권리가액', v: won(Math.round(right)), s: `감정가 ${won(ap.v)} × 비례율 ${Math.round(r * 1000) / 10}%` });
          if (sp) { const d = sp.v - right; nums.push({ k: d >= 0 ? '말씀하신 값 — 분담금' : '말씀하신 값 — 돌려받는 돈', v: won(Math.round(Math.abs(d))), s: `조합원 분양가 ${won(sp.v)} − 권리가액 ${won(Math.round(right))}` }); head = `감정가 ${won(ap.v)} × 비례율 ${Math.round(r * 1000) / 10}% = 권리가액 ${won(Math.round(right))}, 분양가 ${won(sp.v)}이면 ${d >= 0 ? '분담금 ' : '돌려받는 돈 '}${won(Math.round(Math.abs(d)))}이에요`; } }
        else nums.push({ k: '예시(가정 숫자)', v: '감정가 3억 × 비례율 100% = 권리가액 3억 → 분양가 6억이면 분담금 3억', s: '비례율이 90%면 권리가액 2억 7,000만 원, 분담금 3억 3,000만 원' });
        return { head, nums,
          ex: '종전 자산은 사업시행계획인가 고시일을 기준으로 감정평가하고, 조합은 분양신청을 받을 때 분담금 추산액을 알려야 해요. 비례율은 공사비·분양가·사업 기간에 따라 관리처분 뒤에도 바뀔 수 있어서 분담금도 달라질 수 있어요(최종은 이전고시 뒤 청산). 구역의 관리처분계획·조합 총회 자료로 확인하세요.',
          src: [{ nm: '도시 및 주거환경정비법 제74조(관리처분계획 — 종전 자산 가격·분담 규모)', url: 'https://www.law.go.kr/법령/도시및주거환경정비법/제74조' }, { nm: '도시 및 주거환경정비법 제72조(분양신청 — 분담금 추산액 통지)', url: 'https://www.law.go.kr/법령/도시및주거환경정비법/제72조' }, 'cleanup'],
          asOf: '2026년 12월 16일 국가법령정보센터 확인 · 비례율·권리가액 식은 정비사업 실무 공통 식' }; } },
    { id: 'kb_rrc', sc: 'redev_stage', tool: true, when: f => /(재건축초과이익|초과이익환수|재초환|재건축부담금|재건축환수)/.test(f) || (/재건축/.test(f) && /(초과이익|부담금)/.test(f) && !/분담금/.test(f)),
      make: (f, t, M) => {
        const BR = [[8000, 0, 0], [13000, 0.10, 0], [18000, 0.20, 500], [23000, 0.30, 1500], [28000, 0.40, 3000], [Infinity, 0.50, 5000]];
        const fee = v => { if (v <= 8000) return 0; let lo = 8000; for (const [c, r, b] of BR.slice(1)) { if (v <= c) return b + (v - lo) * r; lo = c; } return 0; };
        const pm = M.find(x => /(1인당|조합원|초과이익|이익)\S{0,6}\s*$/.test(t.slice(Math.max(0, x.i - 10), x.i))) || (M.length === 1 ? M[0] : null);
        const nums = [{ k: '면제', v: '조합원 1인당 평균 초과이익 8,000만 원 이하', s: '재건축초과이익 환수에 관한 법률 제12조(2024.3.27 시행 — 그 전 3,000만 원)' },
          { k: '부과율', v: '8,000만 넘는 부분부터 5,000만 원 구간마다 10%·20%·30%·40%, 2억 8,000만 원 초과분 50%', s: '1억 3,000만 이하 10% · 1억 8,000만 이하 500만+20% · 2억 3,000만 이하 1,500만+30% · 2억 8,000만 이하 3,000만+40% · 그 위 5,000만+50%' },
          { k: '초과이익', v: '끝날 때 집값 − 시작할 때 집값 − 정상 집값 상승분 − 개발비용', s: '시작 = 조합설립인가일(10년 넘으면 끝난 날부터 거꾸로 10년) · 끝 = 준공인가일' },
          { k: '1세대 1주택 오래 보유', v: '6년 10% ~ 10년 50% · 15년 60% · 20년 이상 70% 감면', s: '2024.3.27 개정 — 국토교통부 발표(뉴시스 2024.2.1 보도)' },
          { k: '만 60세 이상 1주택', v: '집을 팔 때까지 납부 미루기(담보 제공)', s: '2024.3.27 개정' }];
        let head = '재건축 초과이익이 조합원 1인당 8,000만 원 이하면 부담금이 없고, 넘으면 10~50%를 내요';
        if (pm && pm.v > 0) { const x = fee(pm.v); nums.unshift({ k: '말씀하신 1인당 초과이익 — 부담금', v: x ? won(Math.round(x)) : '0원(면제)', s: `1인당 초과이익 ${won(pm.v)} 기준 · 감면 전` }); head = `1인당 초과이익 ${won(pm.v)}이면 재건축 부담금은 ${x ? won(Math.round(x)) : '없어요(8,000만 원 이하 면제)'}${x ? '이에요(감면 전)' : ''}`; }
        return { head, nums: nums.slice(0, 6),
          ex: '부담금은 준공 뒤 5개월 안에 정해지고, 부과일부터 6개월 안에 내요. 구간 금액은 조합원 1인당 평균이라 조합 전체 부담금을 조합원 수로 나눠 계산해요. 단지별 예정액은 조합·구청에 확인하세요.',
          src: ['rrc', { nm: '찾기쉬운 생활법령정보 — 재건축부담금 산정(부과율 구간·개시시점)', url: 'https://www.easylaw.go.kr/CSA/template/hwp/csm/1170/6-1-2-8/parsed/content.view.html' }, { nm: '찾기쉬운 생활법령정보 — 재건축부담금 부과·납부', url: 'https://www.easylaw.go.kr/CSA/template/hwp/csm/1170/6-1-3-9/parsed/content.view.html' }, { nm: '뉴시스 2024.2.1 — 재건축 1주택자 20년 이상 보유 시 부담금 70% 감면(국토교통부 하위법령 발표)', url: 'https://www.newsis.com/view/NISX20240201_0002612977' }],
          asOf: '2026년 12월 16일 생활법령정보·국토교통부 발표 확인(2024.3.27 시행 개정법)' }; } },
    { id: 'kb_cy_newly', sc: 'cy_where', tool: true, when: f => /(신혼|결혼|혼인)/.test(f) && /(특별공급|특공)/.test(f) && /(자격|조건|요건|소득|자산|기준|되나|될까|돼요|가능|넣을|신청|대상)/.test(f) && !/(유리|뭐가|어느)/.test(f),
      make: () => ({ head: '신혼부부 특별공급은 모집공고일 기준 혼인 7년 이내 무주택 세대가 소득·자산 기준 안이면 넣을 수 있어요',
        nums: [{ k: '혼인 기간', v: '입주자모집공고일 기준 혼인신고일부터 7년 이내', s: '주택공급에 관한 규칙 제41조' },
          { k: '주택', v: '세대 구성원 모두 무주택', s: '주택공급에 관한 규칙 제41조' },
          { k: '소득(민영·국민주택 대표 값)', v: '전년도 도시근로자 월평균소득 140%(맞벌이 160%) 이하 — 물량 50%는 100%(맞벌이 120%) 이하에 먼저', s: '찾기쉬운 생활법령정보 — 단지 공고문 표로 꼭 확인' },
          { k: '소득을 넘으면', v: '남은 추첨 물량에 부동산 자산 기준(공고 표) 안이면 신청', s: '찾기쉬운 생활법령정보' },
          { k: '1순위', v: '혼인 기간 중 자녀를 낳았거나 임신·입양한 세대', s: '찾기쉬운 생활법령정보' }],
        ex: '공공분양(뉴홈 등)은 소득·총자산·자동차 기준이 단지 공고마다 따로 있어요. 소득 %의 실제 금액(가구원 수별)은 매년 바뀌어 모집공고문 표로 확인해야 해요. 같은 단지의 일반공급에도 함께 넣을 수 있어요(특별공급 먼저 발표).',
        src: ['cy_spec', { nm: '찾기쉬운 생활법령정보 — 신혼부부 특별공급 자격(소득·자산·순위)', url: 'https://www.easylaw.go.kr/CSA/template/hwp/csm/1773/2-1-1-9/parsed/content.view.html' }, 'cy'],
        asOf: '2026년 12월 16일 생활법령정보 확인 — 소득·자산 값은 공고마다 다시 확인' }) },
    /* 상가 임대차 갱신(engine #367 12/19 F-comm-05 — '상가 임대차 계약갱신 10년 맞아?'에 주택임대차보호법 제6조의3(1번·2년) 카드가 나감): 상가건물 임대차보호법 기준 */
    { id: 'kb_comm_renew', tool: true, when: f => COMM_Q(f) && /(갱신|10년|십년|묵시|계약기간|임대차기간|재계약|연장|쫓겨|나가라)/.test(f) && !/(권리금(얼마|계산|시세))/.test(f),
      make: () => ({ head: '상가는 계약갱신요구권으로 처음 계약을 포함해 모두 10년까지 계속 쓸 수 있어요 — 만기 6개월 전부터 1개월 전 사이에 요구하세요',
        nums: [{ k: '계약갱신요구', v: '만기 6개월 전부터 1개월 전까지 · 처음 계약 포함 전체 10년 안에서 여러 번', s: '상가건물 임대차보호법 제10조 제1항·제2항' },
          { k: '갱신 거절 사유', v: '월세 3번(3기) 연체, 거짓·부정 계약, 무단 전대, 고의 파손, 철거·재건축(계약 때 알린 경우 등) 같은 정당한 사유가 있을 때만', s: '상가건물 임대차보호법 제10조 제1항 단서' },
          { k: '갱신 때 올릴 수 있는 한도', v: '월세·보증금 5% 이내', s: '상가건물 임대차보호법 제11조 · 시행령 제4조' },
          { k: '묵시적 갱신', v: '집주인이 6개월~1개월 전까지 아무 말 안 하면 같은 조건으로 1년 연장 — 세입자는 언제든 해지 통지, 3개월 뒤 효력', s: '상가건물 임대차보호법 제10조 제4항·제5항' },
          { k: '환산보증금이 지역 기준을 넘어도', v: '계약갱신요구권(10년)·권리금 회수 보호는 적용', s: '상가건물 임대차보호법 제2조 제3항' }],
        ex: '10년은 2018년 10월 16일 이후 새로 맺거나 갱신한 계약부터예요(그 전 계약은 5년). 살림집 전월세(1번·2년)와 다르니 헷갈리지 마세요. 갱신 요구는 문자·내용증명처럼 남는 방법으로 하고, 권리금을 받고 나갈 계획이면 만기 6개월 전부터 새 세입자를 주선할 수 있어요(제10조의4).',
        src: [{ nm: '국가법령정보센터 — 상가건물 임대차보호법 제10조', url: 'https://www.law.go.kr/법령/상가건물임대차보호법/제10조' }],
        asOf: '2026년 12월 19일 상가건물 임대차보호법 확인' }) },
    { id: 'kb_lease_3m', sc: 'deposit_safe', tool: true, when: f => !/(중도|중간에|만기전에(이사|나가|나갈|빼))/.test(f) && !/(올려|올릴|올리|인상|증액|5%|5퍼|얼마까지|거절|거부)/.test(f) && (/(계약갱신|갱신요구|갱신청구|묵시적|임차권등기)/.test(f) || (/(전세|월세|임대차|계약)/.test(f) && /(만기|만료)/.test(f) && /(3개월|석달|세달|90일)/.test(f) && /(뭐|무엇|할일|할것|준비|해야|챙|체크|어떻게)/.test(f) && !/(늦어|늦을|못받|안돌려|반환이늦)/.test(f))),
      make: () => ({ head: '만기 3개월 전이면 계약갱신요구는 아직 할 수 있어요 — 만기 2개월 전까지 더 살지·나갈지 집주인에게 알리세요',
        nums: [{ k: '계약갱신요구', v: '만기 6개월 전부터 2개월 전까지 · 1번 · 2년 더', s: '주택임대차보호법 제6조의3 제1항·제2항' },
          { k: '갱신 때 올릴 수 있는 한도', v: '보증금·월세 5% 이내', s: '주택임대차보호법 제7조 제2항' },
          { k: '묵시적 갱신', v: '집주인이 6~2개월 전, 세입자가 2개월 전까지 아무 말 안 하면 같은 조건으로 2년 연장', s: '주택임대차보호법 제6조 제1항·제2항' },
          { k: '묵시적 갱신 뒤 나가려면', v: '세입자는 언제든 해지 통지 → 3개월 뒤 효력', s: '주택임대차보호법 제6조의2' },
          { k: '보증금을 못 받으면', v: '계약이 끝난 뒤 법원에 임차권등기명령 — 등기된 뒤 이사해도 대항력·우선변제 유지', s: '주택임대차보호법 제3조의3' }],
        ex: '나갈 계획이면 만기 2개월 전까지 문자·내용증명처럼 남는 방법으로 알리고, 새 집 계약 전에 보증금 돌려받을 날을 집주인과 맞춰 두세요. 임차권등기가 등기부에 올라간 것을 확인한 뒤 이사해야 권리가 남아요.',
        src: ['renew', 'lease6', 'lh7', { nm: '주택임대차보호법 제3조의3(임차권등기명령)', url: 'https://www.law.go.kr/법령/주택임대차보호법/제3조의3' }],
        asOf: '2026년 12월 16일 국가법령정보센터 확인' }) },
    { id: 'kb_dsr_over', sc: 'loan_limit', tool: true, when: f => /dsr/i.test(f) && /(넘|초과|over|안되|안나|못받|막혀|막히|어떻게|걸리|걸려)/i.test(f) && !/스트레스/.test(f),
      make: () => { const LR = root.JDJ_LOAN_RULES || (typeof require === 'function' ? (() => { try { return require('./loan-rules.js'); } catch (e) { return null; } })() : null), b = LR ? Math.round(LR.DSR.bank.v * 100) : 40, n = LR ? Math.round(LR.DSR.nonbank.v * 100) : 50;
        return { head: `DSR이 은행 ${b}%(2금융권 ${n}%)를 넘으면 그 선 안쪽까지만 새 대출이 나와요 — 넘는 만큼 한도가 줄거나 못 받아요`,
          nums: [{ k: 'DSR 한도', v: `은행 ${b}% · 2금융권(저축은행·보험·카드 등) ${n}%`, s: '1년 동안 갚는 모든 대출 원리금 ÷ 연 소득 — 금융위원회(2022.7.1부터)' },
            { k: '적용 대상', v: '모든 가계대출 합계가 1억 원을 넘는 사람', s: '금융위원회 차주단위 DSR 3단계' },
            { k: 'DSR 계산에서 빠지는 대출', v: '중도금·이주비 대출, 정책 목적 전세대출(버팀목 등)', s: '금융위원회 대출수요 관리 방안 FAQ(2025.10.15)' },
            { k: '1주택자 수도권·규제지역 전세대출', v: '이자만 DSR에 넣어요(원금은 빼요)', s: '2025.10.29부터 — 금융위원회 FAQ' },
            { k: '정책 모기지(보금자리론 등)', v: 'DSR 대신 DTI 60% 이내로 심사', s: '집예보 대출 규칙표(한국주택금융공사 상품 기준)' }],
          ex: '한도를 늘리려면 신용대출 같은 다른 대출을 먼저 줄이거나, 대출 기간을 늘리거나, 고정금리 기간이 긴 상품(스트레스 금리를 덜 더함)을 고르는 방법이 있어요. 연 소득·다른 대출의 1년 원리금·집값을 알려 주시면 내 한도를 계산해 드려요.',
          src: ['fsc_dsr', { nm: '금융위원회 대출수요 관리 방안 FAQ(2025.10.15)', url: 'https://fsc.go.kr/po020201/85518' }, 'loan'],
          asOf: '2026년 12월 16일 금융위원회 자료·집예보 대출 규칙표 확인' }; } },
    /* ── 일반 지식 안내 2차(12/16 일반 AI 비교 시험 — 일반 AI 가 더 충분히 설명했던 질문 12가지, 실제 AI 도구 rule_info 전용) ──
       숫자는 법령·공식 기관 자료로 확인한 것만(확인일 2026-12-16), 관행 숫자는 '관행(법정 아님)', 예시는 '예시(가정 숫자)'로 따로 표시. 계산은 사용자가 말한 숫자만 */
    { id: 'kb_gap', sc: 'deposit_safe', tool: true, when: f => /갭투/.test(f) && /(뭐|뜻|의미|란|이란|구조|원리|위험|리스크|장단점|단점|주의|설명|어떻게|방법|가능|되나|돼요|될까|해도|괜찮|규제|막혀|금지|하면|할까|얼마|필요)/.test(f) && !/(추천|찾아|골라|목록|순위|top|TOP)/.test(f),
      make: (f, t, M) => {
        const sale = KB_LAB(M, t, /(매매|매매가|집값|시세|가격|매가)\S{0,3}\s*$/), dep = KB_LAB(M, t, /(전세|보증금|전세가)\S{0,3}\s*$/);
        const nums = [{ k: '구조', v: '집값 − 전세보증금 = 내가 넣는 돈(갭) — 나머지는 세입자 보증금으로 채워요', s: '예시(가정 숫자): 5억 원 집에 전세 4억 원이면 내 돈 1억 원(+ 취득세·중개보수)' },
          { k: '전세가율과의 관계', v: '전세가율(전세 ÷ 매매)이 높을수록 갭이 작아요 — 80%면 집값의 20%만 있으면 돼요', s: '갭이 작을수록 적은 돈으로 사지만, 집값이 조금만 내려도 보증금을 돌려주기 어려워져요' },
          { k: '위험 ① 역전세', v: '다음 계약 때 전셋값이 내리면 그 차액을 집주인이 현금으로 돌려줘야 해요', s: '돌려줄 돈이 없으면 보증금 반환 소송·경매로 이어질 수 있어요' },
          { k: '위험 ② 깡통전세', v: '집값이 보증금 + 대출 아래로 떨어지면 세입자 보증금이 위험해져요', s: 'HUG 전세보증보험은 (보증금 + 먼저 잡힌 빚) ≤ 주택가격 90%일 때만 가입 — 세입자가 가입 못 하면 세가 잘 안 나가요' },
          { k: '규제 — 토지거래허가구역', v: '서울 전역·경기 12곳 아파트는 허가 뒤 직접 살아야 해 갭투자가 막혀 있어요', s: '2025.10.20부터(부동산 거래신고법 제11조·제17조) — 2026.12.18 국토교통부 발표로 2027.6.30까지 재지정(화성 동탄구·용인 기흥구·구리시는 2027.12.31까지)' },
          { k: '규제 — 전세대출', v: '1주택자가 수도권·규제지역에서 받는 전세대출은 이자가 DSR에 들어가요', s: '금융위원회 2025.10.29 시행' }];
        let head = '갭투자는 전세를 낀 채 집을 사서 집값과 전세보증금의 차이(갭)만 내 돈으로 내는 투자예요 — 적은 돈으로 살 수 있지만 집값·전셋값이 내리면 보증금을 돌려주지 못할 위험이 커요';
        if (sale && dep && dep.v < sale.v) { const g = sale.v - dep.v, r = Math.round(dep.v / sale.v * 1000) / 10; nums.unshift({ k: '말씀하신 값 — 갭(내 돈)', v: won(g), s: `집값 ${won(sale.v)} − 전세 ${won(dep.v)} · 전세가율 ${r}%` }); head = `집값 ${won(sale.v)}에 전세 ${won(dep.v)}이면 갭(내 돈)은 ${won(g)}, 전세가율은 ${r}%예요 — 세금·중개보수는 따로 들어요`; }
        return { head, nums: nums.slice(0, 7),
          ex: '갭투자를 생각한다면 ① 그 지역이 토지거래허가구역인지(토지이음에서 주소로 확인) ② 전세가율과 최근 전셋값 흐름 ③ 만기 때 역전세가 나도 돌려줄 여윳돈이 있는지를 먼저 보세요. 집값·전세보증금을 알려 주시면 갭과 전세가율을 계산해 드려요.',
          src: ['policy_1015', 'toh11', 'toh17', 'hug', { nm: '금융위원회 대출수요 관리 방안 FAQ(2025.10.15)', url: 'https://fsc.go.kr/po020201/85518' }, { nm: '머니투데이방송 2026.12.8 — 서울 전역·경기 12곳 토지거래허가구역 12월 31일 만료, 정부 이달 중 연장 여부 결정', url: 'https://news.mtn.co.kr/article/2026120816433270807' }],
          asOf: '2026년 12월 16일 정책브리핑·금융위원회·HUG 자료 확인' }; } },
    { id: 'kb_registry', sc: 'contract_check', tool: true, when: f => /(등기부|등기사항|등기열람|등기권리|등기부등본)/.test(f) && /(확인|볼때|보는|뭘|무엇|뭐|체크|어디|발급|떼|열람|읽|봐야|주의|항목|구성|어떻게|방법|보면)/.test(f) && !/(올려|업로드|첨부|분석해|봐줘|읽어줘)/.test(f),
      make: () => ({ head: '등기부(공식 이름 등기사항전부증명서)는 표제부·갑구·을구 세 칸을 보고, 갑구의 소유자·압류·가압류·신탁과 을구의 근저당(빚)을 꼭 확인해요',
        nums: [{ k: '표제부', v: '주소·건물 이름·동호수·면적·구조 — 계약서 주소·면적과 같은지', s: '찾기쉬운 생활법령정보(부동산등기부 확인)' },
          { k: '갑구(소유권)', v: '지금 소유자와 바뀐 내력 · 압류·가압류·가처분·경매개시결정·가등기가 있으면 위험 신호', s: '계약하는 사람이 갑구 마지막 소유자와 같은지 신분증으로 확인' },
          { k: '갑구 — 신탁', v: '소유자가 신탁회사면 신탁원부를 떼어 임대 권한·동의 여부 확인', s: '신탁 등기는 갑구에 적혀요 — 신탁회사(수탁자) 동의 없이 맺은 임대차는 보호받기 어려워요' },
          { k: '을구(소유권 외 권리)', v: '근저당권(채권최고액)·전세권·임차권등기 — 먼저 잡힌 빚이 크면 보증금이 뒤로 밀려요', s: '찾기쉬운 생활법령정보(부동산등기부 확인)' },
          { k: '어디서', v: '대법원 인터넷등기소(www.iros.go.kr) 365일 24시간 · 등기소 · 무인발급기', s: '인터넷 열람 700원 · 발급 1통 1,000원(등기소 열람 1,200원)' },
          { k: '언제', v: '계약 직전·잔금 직전에 다시 떼서 그 사이 새 근저당·가압류가 없는지', s: '전세는 전입신고 다음 날 0시에 효력이 생겨 잔금 날 들어온 근저당보다 늦을 수 있어요' }],
        ex: '말소된 기록은 빨간 줄로 지워져 나오니 지금 살아 있는 권리만 보세요. 근저당 채권최고액 + 내 보증금이 집값에 비해 크면 위험해요. 등기부 파일을 올려 주시면 위험 항목을 짚어 드려요.',
        src: [{ nm: '찾기쉬운 생활법령정보 — 부동산등기부 확인(표제부·갑구·을구·열람 발급 수수료)', url: 'https://www.easylaw.go.kr/CSA/template/hwp/csm/649/3-1-2-15/parsed/content.view.html' }, { nm: '대법원 인터넷등기소', url: 'https://www.iros.go.kr/' }, 'lh3'],
        asOf: '2026년 12월 16일 생활법령정보·인터넷등기소 확인' }) },
    { id: 'kb_presale_member', sc: 'acq_tax', tool: true, when: f => (/분양권/.test(f) && /입주권/.test(f)) || (/(분양권|입주권)/.test(f) && /(차이|다른|다르|뭐|뜻|의미|비교|란|이란)/.test(f) && !/(전매|가점|당첨|청약)/.test(f)),
      make: () => ({ head: '분양권은 청약 당첨·분양 계약으로 새 집을 받을 권리, 입주권은 재개발·재건축 관리처분계획인가로 조합원이 받는 새 집 권리예요 — 둘 다 세금에서 주택 수에 들어갈 수 있어요',
        nums: [{ k: '생기는 때', v: '분양권: 청약 당첨·분양 계약 · 입주권: 관리처분계획인가(조합원)', s: '소득세법 제88조 제9호·제10호(조합원입주권·분양권 정의)' },
          { k: '양도세 주택 수', v: '입주권은 주택 수에 들어가요 · 분양권은 2021.1.1 이후 산 것부터 들어가요', s: '소득세법 제89조 제2항' },
          { k: '취득세 주택 수', v: '2020.8.12 이후 산 분양권·입주권은 다른 집 살 때 주택 수에 들어가요', s: '지방세법 시행령 제28조의4' },
          { k: '취득세 — 분양권', v: '권리를 살 때는 없고, 완공 뒤 잔금 때 주택 세율(1~3%)', s: '지방세법 제11조 — 주택 수에 따라 8%·12% 중과' },
          { k: '취득세 — 입주권', v: '살 때 남아 있는 집·땅 기준으로 내고, 준공 때 새 건물분을 따로', s: '철거 전후·사업 단계에 따라 달라 구청 세무과 확인' },
          { k: '팔 때 단기 세율', v: '분양권 1년 미만 70%·그 뒤 60% · 입주권 1년 미만 70%·2년 미만 60%', s: '소득세법 제104조 제1항 — 입주권은 2년 이상이면 기본세율(6~45%), 지방소득세 10% 별도' },
          { k: '1주택 비과세', v: '입주권은 원래 집 보유 기간을 이어 따져 비과세될 수 있어요', s: '소득세법 제89조 제1항 제4호 — 분양권은 주택이 아니라 비과세 대상이 아니에요' }],
        ex: '입주권은 원래 집에서 시작한 권리라 조합원 분담금·이주비가 함께 따라오고, 분양권은 계약금·중도금·잔금 일정대로 내요. 투기과열지구에서는 조합원 지위 양도 제한(도시정비법 제39조)도 있어요. 언제 샀는지와 다른 집 수를 알려 주시면 세금을 계산해 드려요.',
        src: ['cgt89_2', { nm: '소득세법 제88조(정의 — 조합원입주권·분양권)', url: 'https://www.law.go.kr/법령/소득세법/제88조' }, 'acq_offi', 'cgt104', 'acq11', { nm: '내 손안에 서울 — 분양권 주택 수(소득세법 2021.1.1·지방세법 2020.8.12 이후 취득분)·단기 세율', url: 'https://mediahub.seoul.go.kr/archives/2003126' }],
        asOf: '2026년 12월 16일 국가법령정보센터·서울시 자료 확인' }) },
    { id: 'kb_rebuild_remodel', sc: 'redev_stage', tool: true, when: f => (/재건축/.test(f) && /리모델링/.test(f)) || (/리모델링/.test(f) && /(연한|몇년|조건|요건|수직증축|세대수|안전진단|뭐|뜻|의미|란|이란|차이|가능)/.test(f) && !/(인테리어|집수리|비용얼마|견적)/.test(f)),
      make: () => ({ head: '재건축은 헐고 새로 짓는 것(도시정비법), 리모델링은 뼈대를 남기고 고치거나 늘리는 것(주택법)이에요 — 가능한 시기·진단·늘릴 수 있는 세대 수가 달라요',
        nums: [{ k: '근거 법', v: '재건축: 도시 및 주거환경정비법 · 리모델링: 주택법', s: '재건축은 재건축초과이익 환수 대상, 리모델링은 아님' },
          { k: '가능한 시기 — 재건축', v: '준공 뒤 20~30년 범위에서 시·도 조례로 정한 기간(30년이면 진단 없이 착수)', s: '도시정비법 시행령 제2조 제3항 · 2025.6.4 개정법' },
          { k: '가능한 시기 — 리모델링', v: '사용검사일부터 15년(조례로 15~20년) — 늘리는 리모델링', s: '주택법 제2조 제25호' },
          { k: '진단', v: '재건축: 재건축진단 — 사업시행계획인가 전까지만 통과', s: '2025.6.4부터 안전진단→재건축진단 · 리모델링은 증축형 안전진단, 수직증축은 철거 뒤 2차 진단(주택법 제68조)' },
          { k: '세대 수 늘리기', v: '리모델링: 기존 세대 수의 15% 이내 · 재건축: 정비계획의 용적률 범위에서', s: '주택법 제2조 제25호' },
          { k: '수직증축(리모델링)', v: '기존 15층 이상이면 3개 층, 14층 이하면 2개 층까지', s: '서울시 정비사업 정보몽땅(주택법 시행령)' },
          { k: '면적 늘리기(리모델링)', v: '세대별 전용면적의 30% 이내(전용 85㎡ 미만은 40% 이내)', s: '주택법 제2조 제25호' }],
        ex: '재건축은 새 아파트가 되지만 기간이 길고 초과이익 부담금·분담금이 클 수 있어요. 리모델링은 구조 제약(내력벽)으로 평면 개선에 한계가 있지만 연한이 짧고 진단 문턱이 낮아요. 단지별 진행 단계는 구청·서울시 정비사업 정보몽땅에서 확인하세요.',
        src: ['redev_law', { nm: '토지이음 용어사전 — 리모델링(사용검사일부터 15년·세대수 15%·전용 30/40%)', url: 'https://www.eum.go.kr/web/in/dc/dcDictDet.jsp?termsNo=00187' }, { nm: '서울시 정비사업 정보몽땅 — 공동주택 리모델링(수직증축 3개층·2개층, 주택법 제68조 안전진단)', url: 'https://cleanup.seoul.go.kr/cleanup/view/remodeling.do' }, { nm: '뉴시스 2025.5.27 — 6월 4일부터 안전진단→재건축진단, 사업인가 전까지 통과(개정 도시정비법)', url: 'https://www.newsis.com/view/NISX20250527_0003191418' }, 'rrc'],
        asOf: '2026년 12월 16일 국가법령정보센터·토지이음·서울시 자료 확인' }) },
    { id: 'kb_down_pay', sc: 'contract_check', tool: true, when: f => (/가계약금/.test(f) || (/계약금/.test(f) && /(몇|보통|얼마|비율|퍼센트|%|프로|관행|적정|돌려|반환|포기|배액|해제|파기)/.test(f))) && !/(청약|분양|당첨|중도금대출|전세|월세|보증금)/.test(f),
      make: (f, t, M) => {
        const p = M.length ? M.slice().sort((a, b) => b.v - a.v)[0] : null;
        const nums = [{ k: '계약금', v: '매매가의 10% — 관행(법정 아님)', s: '금액·비율은 당사자가 정해요. 계약서에 적은 금액이 기준' },
          { k: '중도금·잔금', v: '중도금(있으면)과 잔금의 금액·날짜도 계약서로 정해요 — 법으로 정한 비율 없음', s: '잔금 날 소유권 이전 서류와 돈을 맞바꿔요' },
          { k: '계약 해제(해약금)', v: '사는 쪽은 계약금 포기, 파는 쪽은 2배를 돌려주고 해제', s: '민법 제565조 — 중도금을 내는 등 이행에 들어가기 전까지만' },
          { k: '계약금 일부만 냈을 때', v: '해제하려면 받은 돈이 아니라 약속한 계약금 전체가 기준', s: '대법원 2015.4.23 선고 2014다231378' },
          { k: '가계약금', v: '중요 내용(집·값·지급 일정)까지 합의됐으면 본계약 성립으로 봐요', s: '아니면 돌려받을 돈으로 다투는 경우가 많아요 — 판례 해석(법률신문 2025.3.15 변호사 기고), 문자 내용이 중요' },
          { k: '거래 신고', v: '계약일부터 30일 안에 실거래 신고', s: '부동산 거래신고 등에 관한 법률 제3조' }];
        let head = '집 살 때 계약금은 보통 매매가의 10%예요 — 법으로 정한 비율이 아니라 관행이고, 이행에 들어가기 전에는 계약금을 포기(파는 쪽은 2배 반환)하고 계약을 풀 수 있어요';
        if (p && p.v >= 1000) { nums.unshift({ k: '말씀하신 값 — 10%면', v: won(Math.round(p.v * 0.1)), s: `매매가 ${won(p.v)} × 10%(관행)` }); head = `매매가 ${won(p.v)}이면 관행대로 10%일 때 계약금은 ${won(Math.round(p.v * 0.1))}이에요 — 법정 비율은 아니라 협의로 정해요`; }
        return { head, nums: nums.slice(0, 7),
          ex: '가계약금을 보낼 때는 "계약금의 일부"인지, 계약이 안 되면 돌려받는지를 문자로 남겨 두세요. 계약금은 등기부상 소유자 본인 계좌로 보내야 안전해요.',
          src: [{ nm: '민법 제565조(해약금)', url: 'https://www.law.go.kr/법령/민법/제565조' }, { nm: '대법원 2015.4.23 선고 2014다231378 판결(약정 계약금 기준 해약금)', url: 'https://law.go.kr/LSW/precInfoP.do?precSeq=178017' }, { nm: '법률신문 2025.3.15 — 부동산 가계약금을 둘러싼 법률관계(변호사 기고)', url: 'https://www.lawtimes.co.kr/news/articleView.html?idxno=206322' }, { nm: '부동산 거래신고 등에 관한 법률 제3조(30일 안 신고)', url: 'https://www.law.go.kr/법령/부동산거래신고등에관한법률/제3조' }],
          asOf: '2026년 12월 16일 국가법령정보센터 확인 · 10%는 관행' }; } },
    { id: 'kb_shop_yield', sc: '', tool: true, when: f => /(상가|건물|빌딩|근생|근린생활|꼬마빌딩|지식산업센터)/.test(f) && /(수익률|임대수익)/.test(f) && !/오피스텔/.test(f) && !/(한도|RTI|이자상환)/i.test(f),
      make: (f, t, M) => KB_YIELD(f, t, M, 'shop') },
    { id: 'kb_offi_yield', sc: '', tool: true, when: f => /오피스텔/.test(f) && /(수익률|임대수익|월세수익)/.test(f) && !/(한도|RTI|이자상환)/i.test(f),
      make: (f, t, M) => KB_YIELD(f, t, M, 'offi') },
    { id: 'kb_gongsi', sc: 'prop_tax', tool: true, when: f => /(공시지가|공시가격|공시가|개별주택가격|공동주택가격)/.test(f) && /(어디|조회|확인|보는|볼수|찾|열람|사이트|언제|발표|기준일|공시일|뭐|뜻|의미|차이|이의)/.test(f) && !/(종부세|재산세|건보료|얼마나와|계산)/.test(f),
      make: () => ({ head: '공시가격·공시지가는 국토교통부 \'부동산 공시가격 알리미\'(www.realtyprice.kr)에서 주소로 조회해요 — 매년 1월 1일 기준 값이고 아파트·주택은 4월 말에 확정돼요',
        nums: [{ k: '조회', v: '부동산 공시가격 알리미 — 공동주택(아파트·연립·다세대)·개별 단독주택·표준지·개별공시지가', s: '단독주택은 시·군·구청 누리집에서도' },
          { k: '기준일', v: '매년 1월 1일(그 뒤 새로 생긴 공동주택 등은 6월 1일 기준 추가 공시)', s: '서울시 세목별 안내 · 부동산 가격공시에 관한 법률' },
          { k: '확정 공시', v: '공동주택·개별주택 보통 4월 30일 · 개별공시지가 4월 말~5월 말(시·군·구 공고)', s: '경주시·하남시 공시 일정표 — 해마다 공고로 확인' },
          { k: '이의신청', v: '공시일부터 30일 안', s: '예: 개별주택 4.30 공시 → 4.30~5.29' },
          { k: '단위', v: '개별공시지가는 ㎡당 고시 — 집예보 표기는 3.3㎡당(㎡당 × 3.305785) 먼저, 공식 ㎡당 값은 괄호로', s: '대표 규칙: 면적당 가격은 모든 자료 3.3㎡당' },
          { k: '어디에 쓰이나', v: '재산세·종부세(6월 1일 소유자), 건강보험료, 자산 기준', s: '지방세법 제114조 · 빌라 전세보증보험 주택가격(공시가격 × 140%, HUG 상품개요)' }],
        ex: '공시가격은 보통 시세보다 낮아요. 공시지가는 땅값으로 ㎡당 고시되는데, 집예보는 익숙한 3.3㎡당으로 바꿔(㎡당 값 × 3.305785) 공식 ㎡당 값과 함께 보여 드려요(예: 3.3㎡당 17만 2,900원(공시지가 ㎡당 52,300원)). 공시가격은 땅과 건물을 합친 집값이에요. 주소를 알려 주시면 보유세 계산에 쓰는 법을 알려 드려요.',
        src: ['realty', { nm: '서울특별시 — 주택 공시가격 안내(공시기준일 1월 1일·추가분 6월 1일, 열람 사이트)', url: 'https://news.seoul.go.kr/gov/archives/200156' }, { nm: '경주시 — 개별주택가격 기준일·결정공시일(1.1 기준 4.30 공시, 이의신청 4.30~5.29)', url: 'https://www.gyeongju.go.kr/area/page.do?mnu_uid=4499' }, { nm: '하남시 — 개별공시지가(1.1 기준 4월 말 결정·공시)', url: 'https://www.hanam.go.kr/sotong/contents.do?key=11834' }, 'prop115'],
        asOf: '2026년 12월 16일 국토교통부 공시가격 알리미·지자체 공시 일정 확인' }) },
    { id: 'kb_hai', sc: '', tool: true, when: f => /(주택구입부담지수|주택구입부담|k-?hai|(?:^|[^a-z])hai(?:[^a-z]|$))/i.test(f),
      make: () => ({ head: '주택구입부담지수(K-HAI)는 중간 소득 가구가 중간 가격 집을 표준 대출로 살 때 원리금 갚는 부담이 얼마나 큰지 보여 주는 지수예요 — 100이면 적정 부담(소득의 약 25%)을 그대로 쓰는 수준이에요',
        nums: [{ k: '뜻', v: '중위소득 가구가 표준대출로 중위가격 주택을 살 때의 대출 상환 부담', s: '한국주택금융공사 주택금융통계시스템' },
          { k: '100 기준', v: '100 = 적정 부담액(소득의 약 25%)만큼 원리금을 냄', s: '100보다 크면 부담이 크고 작으면 여유 — 예: 90.1이면 적정 부담액의 90.1%를 원리금으로 쓴다는 뜻' },
          { k: '발표', v: '한국주택금융공사 — 분기마다(전국·시도별)', s: '주택금융통계시스템(houstat.hf.go.kr)' },
          { k: '쓰는 자료', v: '한국부동산원 아파트 중위가격 · 한국은행 신규취급 주택담보대출 금리 · 통계청 가계동향조사 중위소득', s: '한국주택금융공사 K-HAI 안내' }],
        ex: '지수가 오르면 집값이나 금리가 소득보다 빨리 올라 사기 어려워졌다는 뜻이에요. 지역끼리, 같은 지역의 예전과 비교할 때 쓰고, 최신 값은 주택금융통계시스템에서 확인하세요. 내 소득·집값으로 실제 부담을 보려면 알려 주세요 — 월 상환액을 계산해 드려요.',
        src: [{ nm: '한국주택금융공사 주택금융통계시스템 — 주택구입부담지수(K-HAI)', url: 'https://houstat.hf.go.kr/research/portal/theme/indexStatKHAIPage.do' }, { nm: 'SBS Biz — 분기마다 산출되는 주택구입부담지수(한국주택금융공사 자료)', url: 'https://biz.sbs.co.kr/amp/article/20000227639' }],
        asOf: '2026년 12월 16일 한국주택금융공사 주택금융통계시스템 확인(값은 넣지 않음)' }) },
    { id: 'kb_cgt_timing', sc: 'transfer_tax', tool: true, when: (f, t, M) => /(양도세|양도소득세)/.test(f) && /(줄이|아끼|절세|덜내|적게|언제팔|매도시점|파는시점|팔시점|타이밍|언제파|언제매도|시기)/.test(f) && M.length === 0,
      make: () => ({ head: '양도세는 파는 날에 따라 크게 달라져요 — 1주택이면 2년 보유(조정대상지역에서 샀으면 2년 거주)를 채운 뒤, 여러 채면 1·2년 단기 세율 구간을 넘긴 뒤 파는 것이 기본이에요',
        nums: [{ k: '1세대 1주택 비과세', v: '2년 이상 보유(조정대상지역에서 샀으면 2년 거주도)', s: '소득세법 시행령 제154조(2017.8.3 이후 취득) · 12억 원 넘는 부분만 과세(소득세법 제89조)' },
          { k: '단기 세율(주택·입주권)', v: '1년 미만 70% · 1년 이상 2년 미만 60% — 2년을 넘기면 기본세율(6~45%)', s: '소득세법 제104조 제1항(지방소득세 10% 별도)' },
          { k: '장기보유특별공제', v: '3년 이상 보유부터 연 2%(15년 30%)', s: '소득세법 제95조 제2항 — 1세대 1주택(2년 이상 거주)은 보유 연 4% + 거주 연 4%(최대 80%)' },
          { k: '다주택 중과', v: '파는 날 조정대상지역이면 2주택 +20%p · 3주택 이상 +30%p', s: '소득세법 제104조 제7항 — 장기보유특별공제 없음, 한시 배제는 2026.5.9 종료' },
          { k: '개정(2026.12.2 국회 통과·공포 전)', v: '중과 완화: 2027년 +5·10%p, 2028년 +10·15%p(2년 이상 보유)', s: '2028년 양도분부터 장기보유특별공제 → 장기거주 소득공제(1주택 보유 연 2% + 거주 연 6%, 한도 20억 원) — 공포 뒤 최종 확인' },
          { k: '날짜 세는 법', v: '산 날·판 날은 잔금일(등기를 먼저 했으면 등기일) — 하루 차이로 세율이 바뀔 수 있어요', s: '소득세법 시행령 제162조' },
          { k: '기본공제', v: '1년에 250만 원 — 여러 채면 해를 나눠 팔면 공제·누진세율 구간을 한 번 더 써요', s: '소득세법 제103조' }],
        ex: '여러 채라면 차익이 작은 집을 먼저 팔고 마지막 1채를 비과세 요건에 맞춰 파는 순서도 세금을 바꿔요. 산 날·산 값·팔 값·집 수·거주 기간을 알려 주시면 날짜별로 세금을 계산해 드려요.',
        src: ['cgt154', 'cgt_law', 'cgt104', { nm: '소득세법 제95조(양도소득금액 — 장기보유특별공제)', url: 'https://www.law.go.kr/법령/소득세법/제95조' }, { nm: '소득세법 시행령 제162조(양도 또는 취득의 시기)', url: 'https://www.law.go.kr/법령/소득세법시행령/제162조' }, { nm: '소득세법 제103조(양도소득 기본공제)', url: 'https://www.law.go.kr/법령/소득세법/제103조' }, 'cgt_reform'],
        asOf: '2026년 12월 16일 국가법령정보센터 확인 · 개정안은 2026.12.2 국회 통과(공포 전)' }) },
    { id: 'kb_fraud', sc: 'deposit_safe', tool: true, when: f => (/(전세사기|깡통전세|보증금사기|전세사고|전세피해)/.test(f) || (/(전세|임대차|보증금)/.test(f) && /사기/.test(f))) && /(예방|체크|확인|피하|조심|방법|막|주의|어떻게|리스트|안당|당하지|대비|뭐|무엇|할일)/.test(f),
      make: () => { const H = root.JDJ_HUG || (typeof require === 'function' ? (() => { try { return require('./hug-core.js'); } catch (e) { return null; } })() : null), c = H && H.CAP ? H.CAP : { metro: 70000, other: 50000 };
        return { head: '전세사기는 계약 전 선순위(먼저 잡힌 빚·세금) 확인, 입주 날 전입신고 + 확정일자, 전세보증보험 가입 세 가지로 대부분 막을 수 있어요',
          nums: [{ k: '① 선순위 확인', v: '등기부 갑구(압류·가압류·신탁)·을구(근저당) — 계약 전·잔금 전 두 번', s: '보증금 + 먼저 잡힌 빚이 집값에 가까우면 위험' },
            { k: '② 집주인 정보 요구', v: '확정일자 부여 현황(먼저 들어온 세입자 보증금)·납세증명서를 계약 때 보여 달라고 할 수 있어요', s: '주택임대차보호법 제3조의7(임대인의 정보 제시 의무)' },
            { k: '③ 미납 국세 열람', v: '계약 뒤 입주 전까지는 보증금 1,000만 원을 넘으면 집주인 동의 없이 세무서에서 열람', s: '국세징수법 제109조 — 세금이 보증금보다 먼저 가져갈 수 있어요' },
            { k: '④ 전입신고 + 확정일자', v: '입주 + 전입신고 다음 날 0시 대항력, 확정일자로 우선변제권', s: '주택임대차보호법 제3조 제1항·제3조의2 제2항 — 경매 때 순서대로 먼저 돌려받을 권리' },
            { k: '⑤ 전세보증보험(HUG)', v: `(보증금 + 선순위 빚) ≤ 주택가격 90% · 보증금 수도권 ${won(c.metro)} · 그 밖 ${won(c.other)} 이하`, s: 'HUG 전세보증금반환보증 상품개요 — 계약 전에 가입 가능한지 먼저 확인' },
            { k: '⑥ 돈 보내기', v: '계약금·잔금은 등기부상 소유자 본인 계좌로 · 대리인이면 위임장·인감증명서', s: '중개사무소 등록 여부도 확인' }],
          ex: '잔금 날 집주인이 새로 대출을 받으면 그 근저당이 내 전입신고(다음 날 효력)보다 앞설 수 있어요 — 계약서에 "잔금 다음 날까지 담보 설정 금지" 특약을 넣으세요. 매매 시세와 보증금을 알려 주시면 전세가율과 보증보험 가능 여부를 계산해 드려요.',
          src: ['lh3', { nm: '주택임대차보호법 제3조의7(임대인의 정보 제시 의무)', url: 'https://www.law.go.kr/법령/주택임대차보호법/제3조의7' }, { nm: '국세징수법 제109조(미납국세 등의 열람)', url: 'https://www.law.go.kr/법령/국세징수법/제109조' }, 'hug', { nm: '찾기쉬운 생활법령정보 — 부동산등기부 확인', url: 'https://www.easylaw.go.kr/CSA/template/hwp/csm/649/3-1-2-15/parsed/content.view.html' }],
          asOf: '2026년 12월 16일 국가법령정보센터·HUG 상품개요 확인' }; } },
    { id: 'kb_loan_inv', sc: 'loan_limit', when: (f, t) => /(월|매달|매월|한달|달마다)/.test(f) && /(상환|갚|납입|원리금|낼수|낼돈)/.test(f) && /(빌릴|빌려|대출받을|원금|얼마까지|한도|최대)/.test(f) && /(계산|공식|얼마|방법|역산|몇|구하|어떻게)/.test(f) && !existingPay(t),   // 기존 대출 매달 납입액·1년 원리금을 알려 주는 말은 '월 상환액 → 빌릴 원금' 공식이 아님(calc #385 H1 실제 AI 50538689636 MON#1)
      make: (f, t, M) => {
        /* 공용 금액 역할 표: 새 대출에 감당할 월 상환액(payCap)이 역산 금액, 기존 대출 매달 납입액·1년 원리금은 DSR 에서 따로 빼는 부담(ChatGPT 12/20 06:33) */
        const D0 = DSC(), AM = D0 && D0.amountsOf ? (() => { try { return D0.amountsOf(t, { moneys, extract }); } catch (e) { return []; } })() : [];
        const capA = AM.find(a => a.role === 'payCap'), exMon = AM.filter(a => a.role === 'debtMon').pop(), exYr = AM.filter(a => a.role === 'debtPay').pop();
        const pay = capA ? { v: capA.v } : (KB_LAB(M.filter(x => !AM.some(a => a.i === x.i && (a.role === 'debtMon' || a.role === 'debtPay'))), t, /(월|매달|매월|한\s*달|달마다)\S{0,4}\s*$/) || (M.length === 1 && !exMon && !exYr ? M[0] : null));
        const RT0 = D0 && D0.ratesOf ? D0.ratesOf(t) : { nw: null }, yr = Array.from(String(t).matchAll(/(\d{1,2})\s*년/g)).find(x => +x[1] >= 2);
        const rGiven = RT0.nw != null, rp = rGiven ? RT0.nw : DEF_RATE(), n = yr ? +yr[1] * 12 : 360, tGiven = !!yr;
        const P = (A, r, k) => { const i = r / 100 / 12; return A * (1 - Math.pow(1 + i, -k)) / i; };
        const nums = [{ k: '공식(원리금균등)', v: '빌릴 수 있는 원금 = 월 상환액 × (1 − (1 + 월이율)^−개월 수) ÷ 월이율', s: '월 상환액 = 원금 × 월이율 ÷ (1 − (1 + 월이율)^−개월 수)를 거꾸로 푼 식' },
          { k: '월이율·개월 수', v: '월이율 = 연 금리 ÷ 12 · 개월 수 = 대출 기간(년) × 12', s: '예: 연 4% → 월 0.333…% · 30년 → 360개월' },
          { k: '예시(가정 숫자)', v: `월 150만 원 · 연 4% · 30년 → 약 ${won(Math.round(P(150, 4, 360)))}`, s: `같은 월 150만 원이라도 연 5%면 약 ${won(Math.round(P(150, 5, 360)))}` },
          { k: '실제 한도의 상한', v: 'DSR — 1년 원리금 합계(새 대출 + 다른 대출) ÷ 연 소득 ≤ 은행 40%', s: '연 소득 × 40% ÷ 12 − 다른 대출 월 원리금 = 새 대출에 쓸 수 있는 월 상환액' },
          { k: '그리고', v: 'LTV(집값 대비 비율)·지역별 최대 금액·스트레스 금리도 함께 적용돼 이 값보다 적게 나올 수 있어요', s: '집예보 대출 규칙표' }];
        let head = '월 상환액으로 빌릴 수 있는 원금은 \'월 상환액 × (1 − (1 + 월이율)^−개월 수) ÷ 월이율\'로 계산해요(원리금균등)';
        if (pay && rp > 0 && rp <= 20 && n >= 12 && n <= 600) { const v = Math.round(P(pay.v, rp, n)), asm = [rGiven ? '' : `금리 연 ${rp}%`, tGiven ? '' : `${n / 12}년`].filter(Boolean);
          nums.unshift({ k: '말씀하신 값 — 빌릴 수 있는 원금', v: `약 ${won(v)}`, s: `월 ${won(pay.v)} · 연 ${rp}% · ${n / 12}년(${n}개월) 원리금균등${asm.length ? ` — ${asm.join('·')}: 대출 계산기 기본 가정` : ''}` });
          head = `새 대출을 월 ${won(pay.v)}씩 연 ${rp}%${rGiven ? '' : '(가정)'}로 ${n / 12}년${tGiven ? '' : '(가정)'} 갚으면 빌릴 수 있는 원금은 약 ${won(v)}이에요(원리금균등)`; }
        if (exMon || exYr) { const yv = exYr && (!exMon || exYr.i > exMon.i) ? exYr.v : exMon.v * 12;
          nums.splice(1, 0, { k: '기존 대출 부담(따로 빠짐)', v: `1년 원리금 ${won(yv)}${exMon && yv === exMon.v * 12 ? `(매달 ${won(exMon.v)} × 12)` : ''}`, s: '기존 대출은 새 대출 원금에서 빼지 않고, 소득 기준(DSR) 한도에서 연 소득 × 40%와 함께 따져요 — 연 소득을 알려 주시면 함께 계산해요' }); }
        return { head, nums: nums.slice(0, 6),
          ex: '원금균등이나 거치 기간이 있으면 첫 달 부담이 달라 같은 식을 쓸 수 없어요. 연 소득·다른 대출·집값을 알려 주시면 DSR·LTV까지 넣은 실제 한도를 계산해 드려요.',
          src: ['fsc_dsr', 'loan', 'hf'], asOf: '2026년 12월 16일 확인 — 원리금균등 공식(금융권 공통 계산식)·DSR 은행 40%(금융위원회)' }; } },
    /* ── 전세 ── */
    { id: 'jeonse_ratio', sc: 'deposit_safe', when: (f, t, M) => /(전세|보증금)/.test(f) && /(매매|시세|집값)/.test(f) && M.length >= 2 && (/(위험|안전|깡통|괜찮|걱정|떼일|떼이|돌려받|못받)/.test(f) || /전세가율\S{0,6}(얼마|몇|계산|어떻|어때|돼|되)/.test(f)) && !!jsRoles(t, M),
      /* #367 12/21 ChatGPT 실증 CG05(50684142389): '매매가 5억 전세보증금 4억 + 선순위 근저당 8천'에서 ① '전세가율 얼마야?'는 위험 말이 없어 이 카드를 못 타고 계산기가 되물음
         ② 근저당을 넣어 다시 묻자 다른 카드가 '보증금 5억 원'(첫 금액)과 합산 비율을 '전세가율'로 표시 → 금액 역할(매매·보증금·근저당)을 앞말로 가르고, 전세가율과 '보증금 + 근저당' 비율을 따로 계산 */
      make: (f, t, M) => { const R = jsRoles(t, M); if (!R) return null; const { sale, dep, mort } = R, pc = x => Math.round(x / sale * 1000) / 10, r = pc(dep), lvOf = x => x >= 90 ? '위험' : x >= 80 ? '주의' : '괜찮은 편';
        const tot = mort ? pc(dep + mort) : null, lv = lvOf(tot != null ? tot : r);
        const nums = [{ k: '매매 시세', v: won(sale) }, { k: '보증금', v: won(dep) }, { k: '전세가율', v: `${r}%`, s: `보증금 ${won(dep)} ÷ 매매 ${won(sale)}` }];
        if (mort) nums.push({ k: '근저당 등 선순위 빚', v: won(mort), s: '말씀하신 값 — 등기부 채권최고액이면 실제 빚보다 클 수 있어요' }, { k: '보증금 + 선순위 빚 비율', v: `${tot}%`, s: `(${won(dep)} + ${won(mort)}) ÷ ${won(sale)} — 전세가율과 다른 값` });
        nums.push({ k: '전세보증보험(HUG)', v: dep + (mort || 0) <= sale * 0.9 ? `보증금${mort ? ' + 빚' : ''}이 시세의 90% 이하 — 가입 기준 안쪽${mort ? '' : '(빚이 없을 때)'}` : `보증금${mort ? ' + 빚' : ''}이 시세의 90%를 넘어 가입이 어려워요` });
        return { head: mort ? `전세가율 ${r}%, 근저당까지 더하면 ${tot}% — ${lv}이에요` : `전세가율(보증금 ÷ 매매 시세) ${r}% — ${lv}이에요`, nums,
          ex: (mort ? '집이 경매로 팔리면 선순위 빚을 먼저 갚고 남은 돈으로 보증금을 돌려받아요. 그래서 보증금과 선순위 빚을 합친 비율로 위험을 봐요. 비율이 낮아도 반환을 보장하지는 않아요. ' : '80% 이상이면 집값이 조금만 내려도 돌려받기 어려울 수 있어요(깡통전세). 등기부의 빚(근저당)까지 더하면 더 높아져요. ') + '빌라는 공시가격의 126%까지가 보증보험 기준이에요.', src: ['hug', 'lh3'],
          ask: mort ? { key: 'senior2', t: '근저당 금액이 등기부의 채권최고액인가요, 실제 남은 대출인가요? 다른 세입자의 선순위 보증금도 있나요?', why: '이걸 여쭤보는 이유: 보증금보다 먼저 갚는 돈이 많을수록 돌려받지 못할 위험이 커져요' } : { key: 'senior', t: '등기부에 근저당(빚)이 있나요? 있으면 금액을 알려 주시면 빚까지 넣어 다시 따져 드려요.', why: '이걸 여쭤보는 이유: 집에 먼저 잡힌 빚은 보증금보다 먼저 갚아서, 빚이 클수록 보증금을 돌려받지 못할 위험이 커져요' } }; } },
    /* 표본이 없거나 한 건뿐인 질문(engine #143 S56·S59·S60) — 자료 부족을 '안전'·'대표 시세'로 바꾸지 않고, 면적으로 방 개수를 짐작하지 않아요 */
    { id: 'jeonse_nosample', sc: 'deposit_safe', when: f => /(전세|보증금)/.test(f) && /(최근|요즘)?(전세)?(거래|실거래|시세)\S{0,3}(가|이)?(없|안나|안올라|0건|하나도없)/.test(f) && /(안전|위험|괜찮|떼일|돌려받|알수)/.test(f),
      make: (f, t, M) => ({ head: '최근 전세 거래가 없으면 \'안전하다\'고 판단할 근거가 없는 거예요 — 거래 자료와 빚 확인을 따로 봐야 해요', nums: [{ k: '거래 자료', v: '비교할 최근 전세 거래 없음 — 안전·위험 어느 쪽으로도 판단하지 않아요' }, { k: '대신 볼 기준', v: '매매 시세(빌라는 공시가격 × 140%)로 전세가율 계산' }, { k: '빚 확인', v: '등기부등본 근저당·압류 — 거래 자료와 상관없이 꼭 확인' }],
        ex: '거래가 없다는 건 비교할 시세가 없다는 뜻이지 안전하다는 뜻이 아니에요. 빌라(다세대)는 거래가 드물어 비슷한 크기·연식의 이웃 빌라 거래를 함께 보고, 전세보증보험(HUG) 가입 가능 여부(보증금 + 빚이 공시가격의 126% 이하)로 한 번 더 확인하세요.', src: ['hug', 'molit_rt'], ask: { key: 'kb', t: '이 집 공시가격(또는 매매 시세)과 등기부의 근저당 금액을 알려 주시면 전세가율을 계산해 드려요.', why: '이걸 여쭤보는 이유: 최근 거래가 없어도 공시가격과 빚으로 보증금이 집값의 몇 %인지 계산할 수 있고, 그 비율로 돌려받기 어려운지가 갈려요' } }) },
    { id: 'one_deal', sc: '', when: f => /(거래|실거래|매매)\S{0,4}(한건|1건|하나|단한건)(뿐|밖에|만)?/.test(f) && /(시세|비교|믿|대표|기준|봐도|써도)/.test(f),
      make: () => ({ head: '거래 한 건은 그 집의 한 번 가격이지 시세가 아니에요 — 비교할 때는 표본이 적다고 표시하고 봐야 해요', nums: [{ k: '먼저 볼 것', v: '그 거래의 계약일·전용면적·층·해제 여부' }, { k: '넓혀 보기', v: '같은 동네 비슷한 크기·연식 빌라 거래를 1~3년으로' }, { k: '함께 볼 값', v: '공시가격(두 빌라를 같은 기준으로 비교)' }],
        ex: '거래가 한 건뿐이면 급매·특수 거래인지 알 수 없어서 대표 시세로 쓰거나 둘 중 어느 쪽이 싸다고 단정하지 않아요. 해제(취소)된 거래는 빼고, 계약일이 오래됐으면 지금 값과 차이가 클 수 있어요.', src: ['molit_rt', 'realty'], ask: { key: 'two', t: '두 빌라의 주소(동·건물 이름)나 면적을 알려 주시면 같은 기준으로 나란히 볼게요.', why: '이걸 여쭤보는 이유: 면적·연식이 다르면 거래가를 그대로 비교할 수 없어서, 면적당(3.3㎡당) 가격과 공시가격으로 맞춰 봐야 해요' } }) },
    { id: 'room_area', sc: '', when: f => /(같은|동일|똑같은)(전용)?(면적|평형|평수|크기)/.test(f) && /방\S{0,1}(개수|갯수|수|몇개)|방이몇/.test(f),
      make: (f) => ({ head: '같은 전용면적이라도 방 개수는 다를 수 있어요 — 면적만으로 방 개수를 짐작하지 않아요', nums: [{ k: '아파트', v: '조건으로 집 찾기에서 방 개수 자료가 있는 단지만 확인 — 없으면 \'방 개수 미확인\'으로 따로 표시' }, { k: '빌라·다세대', v: '타입 자료가 거의 없어 평면도·현장으로 확인(자료 없으면 미확인)' }],
        ex: (/빌라|다세대|연립/.test(f) ? '빌라는 같은 건물 안에서도 호마다 방 배치가 다른 경우가 많아요. ' : '') + '같은 면적에 방 2개·3개 타입이 함께 있는 단지도 있어요. 매물 정보의 방 개수는 중개사에게 평면도를 받아 맞는지 확인하세요.', src: [] }) },
    { id: 'jeonse_safe', sc: 'deposit_safe', when: f => /(보증금|전세)/.test(f) && /(안전한지|안전해|안전할까|안전한가|안전하나|안전할지|안전해요|떼일|떼이|못\s*받을|돌려받|봐주세요|봐줘|괜찮은지)/.test(f) && !/(보증보험|확정일자|전입)/.test(f) && !(/전세대출/.test(f) && /집을?사려.*예산/.test(f))
      && !(/월세/.test(f) && /(어느쪽|뭐가|어떤게|중에?(뭐|어느)|중어느|비교|vs|나은지|나을지|낫|덜드|유리)/i.test(f)),   // '월세와 전세 중 어느 쪽이 나은지 봐줘'는 비교(wolse_conv) — '봐줘'로 보증금 걱정 카드가 나오던 것(engine #174 PR #281)   // '전세 보증금 안전할까'(내 비서 시작 질문 글을 그대로 쳐도 — 2026-12-09)
      make: (f, t, M) => { const dp = jsRoles(t, M, 1); return ({ head: `${dp && dp.dep ? `보증금 ${won(dp.dep)}, ` : ''}돌려받을 수 있는지는 집값과 빚을 함께 봐야 해요`, nums: [{ k: '전세가율', v: '보증금 ÷ 매매 시세 — 80% 미만 괜찮은 편 · 90% 이상 위험' }, { k: '근저당이 있으면', v: '(보증금 + 선순위 빚) ÷ 매매 시세로 따로 봄 — 전세가율과 다른 값' }, { k: '전세보증보험(HUG)', v: '보증금 + 빚이 시세의 90%(빌라는 공시가격의 126%) 이하' }],
        ex: '계약 전에 등기부등본으로 집주인과 근저당을 확인하고, 이사 당일 전입신고와 확정일자를 받아 두세요.', src: ['hug', 'lh3'], ask: { key: 'kb', t: '이 집 매매 시세(빌라는 공시가격)와 등기부의 근저당 금액을 알려 주시면 전세가율을 계산해 드려요. 단지 이름을 알려 주셔도 돼요.', why: '이걸 여쭤보는 이유: 시세 대비 보증금(전세가율)이 80%를 넘으면 집값이 조금만 내려도 돌려받기 어려워져서, 시세를 알아야 위험을 판단해요' } }); } },
    { id: 'hug_ins', sc: 'deposit_safe', when: f => /(보증보험|반환보증)/.test(f),
      make: () => { const H = root.JDJ_HUG || (typeof require === 'function' ? require('./hug-core.js') : null), c = H && H.CAP ? H.CAP : { metro: 70000, other: 50000 };
        return { head: '전세보증보험(HUG 전세보증금반환보증) 가입 기준', nums: [{ k: '보증금', v: `수도권 ${won(c.metro)} · 그 밖 ${won(c.other)} 이하` }, { k: '보증금 + 빚', v: '주택가격의 90% 이하(공시가격으로 보면 126% 이하)' }, { k: '언제까지', v: '계약 기간의 절반이 지나기 전' }],
          ex: '주택가격은 아파트는 시세, 빌라·단독은 공시가격의 140%로 봐요. 보증료는 보증금·전세가율에 따라 연 0.1~0.2%대예요. 가입되면 크게 안전해지지만, 조건을 못 맞추면 가입이 거절되고 서류 위조 같은 사기는 보증에서 다툼이 생길 수 있어 모든 위험을 막아 주지는 않아요.', src: ['hug'] }; } },
    { id: 'lease_date', sc: 'contract_check', when: f => /(확정일자|전입신고|대항력)/.test(f),
      make: () => ({ head: '이사한 날 바로 전입신고하고 확정일자를 받아요', nums: [{ k: '대항력', v: '전입신고 + 이사(입주) 다음 날 0시부터' }, { k: '우선변제', v: '대항력 + 확정일자 — 경매 때 순서대로 돌려받음' }, { k: '전입신고 기한', v: '이사한 날부터 14일 안(주민등록법)' }],
        ex: '같은 날 집주인이 대출을 받으면 은행이 먼저일 수 있어요. 잔금 날 등기부를 한 번 더 확인하고, 특약에 "잔금 다음 날까지 근저당 설정 금지"를 넣어 두세요.', src: ['lh3', 'jumin16'] }) },
    { id: 'owner_sold', sc: 'deposit_safe', when: f => /(집주인|임대인)/.test(f) && /(팔았|팔렸|매도|바뀌|바뀐)/.test(f),
      make: () => ({ head: '대항력이 있으면 새 집주인이 보증금을 돌려줄 의무를 이어받아요', nums: [{ k: '대항력', v: '전입신고 + 입주를 마쳤으면 있음' }, { k: '새 집주인', v: '임대인 지위를 그대로 이어받음(주택임대차보호법 제3조 제4항)' }],
        ex: '전입신고·확정일자를 받았는지, 새 등기부에 새 근저당이 생겼는지 확인해 보세요. 이어받기를 원하지 않으면 바로 알리고 보증금 반환을 요구할 수 있어요.', src: ['lh3'] }) },
    { id: 'lease_5pct', sc: 'rent_raise', when: f => /(올려|인상|증액|5%|5퍼|오퍼)/.test(f) && /(보증금|전세|월세|집주인|갱신|재계약|신규)/.test(f) && !/(월세로|전환)/.test(f),
      make: f => ({ head: /신규/.test(f) ? '5% 상한은 갱신할 때만이에요 — 새 계약은 정해진 상한이 없어요' : '계약갱신요구권을 쓰면 5%까지만 올려요',
        nums: [{ k: '갱신 요구', v: '만기 6개월~2개월 전, 한 번만(2년 더)' }, { k: '올릴 수 있는 한도', v: '갱신 때 보증금·월세 5% 이내' }, { k: '새 계약', v: '집주인과 새로 합의(5% 상한 없음)' }],
        ex: '집주인(직계가족 포함)이 직접 살겠다고 하면 거절될 수 있어요. 문자·내용증명처럼 남는 방법으로 요구해 두세요.', src: ['renew', 'lh7'] }) },
    { id: 'lease_check', sc: 'contract_check', when: f => /(전세|전월세|월세|임대차|세입)/.test(f) && /(계약전|계약하기전|확인해야|확인할|뭘확인|무엇을확인|체크|사기|조심|주의할)/.test(f),
      make: () => ({ head: '전세 계약 전에 꼭 확인할 것', nums: [{ k: '등기부등본', v: '집주인 이름·근저당(빚)·압류 — 계약 날·잔금 날 두 번' }, { k: '집주인 본인', v: '신분증 확인, 계약금은 집주인 이름 계좌로' }, { k: '전세가율', v: '(보증금 + 빚) ÷ 시세 80% 미만이 안전한 편' }, { k: '이사 날', v: '전입신고 + 확정일자, 전세보증보험 가입' }],
        ex: '세금 체납은 국세·지방세 완납증명서로 확인할 수 있어요(임차인이 열람 가능). 중개사무소가 등록된 곳인지도 확인하세요.', src: ['lh3', 'hug'] }) },
    /* ── 대출·세금 개념 ── */
    /* 58 문서 8장 — 새 질문 시험 48982337722 rule_info nomatch 상위(Claude 초안 · ChatGPT #333 독립 검증 전이라 '확인 중' 표시) */
    { id: 'offi_count', sc: 'acq_tax', tool: true, when: f => /오피스텔/.test(f) && /(주택수|주택으로|주택에포함|주택포함|몇채|다주택|중과)/.test(f),
      make: () => ({ head: '주거용으로 쓰는 오피스텔은 2020년 8월 12일 이후 산 것부터 취득세 주택 수에 들어가요', nums: [{ k: '주택 수 포함', v: '재산세를 주택분으로 내는(주거용) 오피스텔', s: '2020.8.12 이후 취득분' }, { k: '오피스텔 자체를 살 때', v: '주택이 아니라 4.6%(취득세·농특세·지방교육세)' }, { k: '확인 방법', v: '재산세 고지서의 과세 대상(주택/건축물)' }],
        ex: '다른 집을 살 때 이 오피스텔이 주택 수로 세어져 중과 여부가 달라질 수 있어요. ※ 공식 원문 대조 확인 중인 안내예요.', src: ['acq_offi'] }) },
    { id: 'lease_end', sc: 'deposit_safe', tool: true, when: f => /(전세|월세|임대차|세입자|임차인)/.test(f) && /(만기|만료|계약끝|계약종료|나가|갱신거절|통지|보증금(을|를)?못받|보증금반환|반환이늦|안돌려)/.test(f) && !/(중도|중간에|만기전에(이사|나가|나갈|빼))/.test(f),
      make: () => ({ head: '계약을 끝내려면 만기 2개월 전까지 알리고, 보증금을 못 받으면 임차권등기명령부터 해요', nums: [{ k: '세입자 통지', v: '만기 2개월 전까지 갱신하지 않겠다고 알림', s: '문자·내용증명 등 남는 방법으로' }, { k: '집주인 통지', v: '만기 6개월 전부터 2개월 전까지' }, { k: '아무도 안 알리면', v: '같은 조건으로 자동 갱신 — 세입자는 언제든 해지 통보, 3개월 뒤 효력' }, { k: '보증금을 못 받으면', v: '임차권등기명령(이사 가도 대항력 유지) → 지급명령·소송, 보증보험이면 보증기관에 이행 청구' }],
        ex: '이사 나가기 전에 임차권등기가 등기부에 올라간 것을 확인해야 대항력과 우선변제권이 남아요. ※ 공식 원문 대조 확인 중인 안내예요.', src: ['lease6', 'lease33'] }) },
    /* 58 문서 8장 — 새 질문 3회차 49039834238 자료 없음 상위(Claude 초안 · ChatGPT #333 독립 검증 전이라 '확인 중' 표시) */
    { id: 'prop_city', sc: 'prop_tax', tool: true, when: f => /도시지역분/.test(f) || (/재산세/.test(f) && /0\.14/.test(f)),
      make: () => ({ head: '재산세 도시지역분은 재산세 본세가 아니라 과세표준에 0.14%를 곱해요', nums: [{ k: '계산', v: '재산세 과세표준 × 0.14%', s: '지방세법 제112조 제1항 제2호' }, { k: '조례로 바꿀 수 있는 범위', v: '0.23%를 넘지 않는 범위', s: '같은 조 제2항' }, { k: '대상', v: '도시지역 중 지방의회 의결로 고시한 지역' }],
        ex: '그래서 본세에 곱하는 지방교육세(본세의 20%)와 계산 바탕이 달라요. 실제 세액은 그 지자체 조례와 고지서로 확인하세요. ※ 공식 원문 대조 확인 중인 안내예요.', src: ['lt112'] }) },
    { id: 'rti', sc: 'loan_limit', tool: true, when: f => /(RTI|이자상환비율)/i.test(f) || (/(상가|건물|빌딩|꼬마|오피스텔|임대업|다가구)/.test(f) && /(대출|한도)/.test(f) && /(임대수익|월세수익|임대료|월세)/.test(f) && /(기준|얼마|한도|비율|몇)/.test(f)),
      make: () => ({ head: '임대용 건물 대출은 임대수익이 이자의 몇 배인지(RTI)로 먼저 걸러요', nums: [{ k: '계산', v: '연 임대소득 ÷ (이번 대출 + 그 건물 기존 대출의 연 이자)' }, { k: '기준', v: '주택 1.25배 · 비주택(상가·건물) 1.5배 이상', s: '금융위 여신심사 가이드라인(2018)' }, { k: '미달하면', v: '원칙적으로 신규 대출이 어렵고, 은행 심사 의견으로 예외 처리' }],
        ex: '예상 월세(계약 전)를 얼마나 인정할지, 담보 비율은 은행마다 달라요. 실제 한도는 은행 상담으로 확인하세요. ※ 공식 원문 대조 확인 중인 안내예요.', src: ['fsc_rti'] }) },
    { id: 'land_reg', sc: 'acq_tax', tool: true, when: f => /(등기비용|등기비|이전등기|소유권이전|등기할때|등기하면)/.test(f) && /(토지|땅|상가|건물|비용|얼마|항목)/.test(f),
      make: () => ({ head: '토지·건물 소유권 이전 등기 때 드는 돈은 세금·채권·수수료·보수로 나뉘어요', nums: [{ k: '세금', v: '취득세·농어촌특별세·지방교육세(주택이 아닌 토지·건물 보통 합계 4.6%)' }, { k: '국민주택채권', v: '시가표준액 구간별 매입률로 사서 바로 팔면 할인 비용만 부담' }, { k: '수수료·인지세', v: '등기신청 수수료, 계약서 인지세(금액 구간별)' }, { k: '법무사 보수', v: '맡길 때만 — 견적으로 확인' }],
        ex: '취득세는 계산기로 정확히 볼 수 있어요. 채권 할인율과 법무사 보수는 날마다·사무소마다 달라 견적서 항목으로 비교하세요. ※ 공식 원문 대조 확인 중인 안내예요.', src: ['acq11'] }) },
    /* 58 문서 8장 — 12/14 새 질문 상담형 시험 49184745110 '자료 없음으로 끝냄' 42/81 최다(상속·증여 대화 3개에서 38건): 법령에 정해진 기준인데 rule_info 에 없어 '확인하지 못했어요'로 끝남.
       Claude 초안 · ChatGPT #333 독립 검증 전이라 '확인 중' 표시 */
    { id: 'gift_valtime', sc: 'gift_when', tool: true, when: f => /(평가기간|시가인정|감정기관|감정평가기관|시행령제?49조|49조)/.test(f) || (/(상속|증여)/.test(f) && /감정/.test(f) && /(몇|곳|개|둘|두|기간)/.test(f)),
      make: () => ({ head: '상속·증여한 부동산의 시가는 정해진 평가기간 안의 매매·감정·수용 가격으로 봐요', nums: [{ k: '상속', v: '상속개시일 전후 각 6개월', s: '상속세 및 증여세법 시행령 제49조 제1항' }, { k: '증여', v: '증여일 전 6개월부터 증여일 뒤 3개월까지' }, { k: '감정가격', v: '감정기관 둘 이상의 평균', s: '기준시가 10억 원 이하 부동산은 한 곳도 가능' }, { k: '평가기간 밖', v: '평가기준일 전 2년 안 등은 평가심의위원회를 거쳐 시가로 볼 수 있어요' }],
        ex: '같은 단지·비슷한 면적의 매매가(유사 매매사례가액)도 이 기간 안이면 시가가 될 수 있어요. 감정을 받을지는 신고 전에 세무사와 정하세요. ※ 공식 원문 대조 확인 중인 안내예요.', src: ['gift_v49', 'gift60'] }) },
    { id: 'gift_ded', sc: 'gift_when', tool: true, when: f => /증여/.test(f) && /(공제|비과세|세금없이|얼마까지|한도|두분|반반|각각|나눠|합산|10년|십년|조카|형제|사위|며느리)/.test(f) && !/(상속세|이월과세|팔|양도)/.test(f),
      make: () => ({ head: '증여재산공제는 받는 사람 기준으로 10년 동안 합쳐 한 번만 빼 줘요', nums: [{ k: '배우자에게', v: '6억 원' }, { k: '부모·조부모 → 자녀·손자녀', v: '성년 5천만 원 · 미성년 2천만 원' }, { k: '자녀 → 부모', v: '5천만 원' }, { k: '그 밖의 친족(형제·조카 등)', v: '1천만 원', s: '공제되는 친족 범위는 법령 원문 대조 확인 중' }, { k: '부모 두 분이 나눠 주면', v: '아버지·어머니를 한 사람으로 보고 합쳐서 세금 계산', s: '상속세 및 증여세법 제47조 제2항' }],
        ex: '그래서 부모님이 반반 주셔도 공제는 5천만 원 한 번이고, 세금은 합친 금액으로 계산해요. 결혼·출산 때는 부모·조부모에게 받은 돈에 1억 원을 더 빼 줘요(제53조의2). ※ 공식 원문 대조 확인 중인 안내예요.', src: ['gift53', 'gift47'] }) },
    { id: 'heir_order', sc: 'gift_when', tool: true, when: f => /(조카|형제|자매|사촌|상속순위|상속순서|누가상속|상속인이누구|자식이없|자녀가없|자식없|자녀없|애가없)/.test(f) && /(상속|물려|유언|돌아가|죽으면|사망)/.test(f),
      make: () => ({ head: '자녀·부모가 없으면 형제자매가, 그다음은 4촌 이내 친족이 상속해요', nums: [{ k: '상속 순위', v: '① 자녀·손자녀 ② 부모·조부모 ③ 형제자매 ④ 4촌 이내 친족', s: '민법 제1000조 — 배우자는 ①·②와 함께, 없으면 혼자(제1003조)' }, { k: '조카', v: '형제자매가 먼저 세상을 떠났으면 그 몫을 대신 받아요(대습상속)', s: '민법 제1001조 — 형제자매도 없으면 ④순위' }, { k: '유언으로 조카에게 주면', v: '상속인이 아닌 사람에게 준 만큼 상속공제 한도가 줄어요', s: '상속세 및 증여세법 제24조' }, { k: '할증', v: '조카는 손자녀가 아니라 세대생략 할증(30%) 대상이 아니에요', s: '같은 법 제27조' }],
        ex: '상속세는 집만이 아니라 전체 재산·빚과 공제(일괄공제 5억 원 등)로 계산해요. 유언 방식과 상속인 확인은 변호사·세무사와 꼭 확인하세요. ※ 공식 원문 대조 확인 중인 안내예요.', src: ['civ1000', 'inh24', 'inherit'] }) },
    { id: 'gen_skip', sc: 'gift_when', tool: true, when: f => /(손자|손녀|손주|세대생략|세대를건너)/.test(f) && /(증여|상속|물려)/.test(f) && !/(팔|양도|이월과세)/.test(f),
      make: () => ({ head: '자녀를 건너뛰고 손자녀에게 주면 세금에 30%를 더해요(세대생략 할증)', nums: [{ k: '증여 할증', v: '증여세 산출세액의 30%', s: '상속세 및 증여세법 제57조' }, { k: '상속 할증', v: '상속세 산출세액 중 손자녀가 받은 몫에 해당하는 부분의 30%', s: '같은 법 제27조 — 전체 세액이 아니라 그 몫의 비율만큼' }, { k: '미성년 손자녀 + 20억 원 넘게', v: '40%' }, { k: '예외', v: '자녀가 먼저 세상을 떠나 손자녀가 대신 받는 경우는 할증 없음' }],
        ex: '증여재산공제는 손자녀도 직계비속이라 성년 5천만 원·미성년 2천만 원이에요. ※ 공식 원문 대조 확인 중인 안내예요.', src: ['inh27', 'gift57', 'gift53'] }) },
    /* 임대차 3법(12/12 실제 화면 시험 일반 질문 — '자료로 확인 못 함'으로 끝남): 주택임대차보호법 제6조의3·제7조, 부동산 거래신고법 제6조의2 */
    { id: 'rent3', sc: 'deposit_safe', tool: true, when: f => /(임대차3법|임대차삼법|임대차법3|계약갱신청구권이뭐|전월세신고제가뭐|전월세상한제가뭐)/.test(f) || (/(전월세신고제?|임대차신고제?|전월세상한제|계약갱신(?:요구|청구)권|임대차계약신고)/.test(f) && /(언제부터|언제생|언제시행|시행일|시행됐|시행된|몇년(?:도)?부터)/.test(f)),
      make: () => ({ head: '임대차 3법은 계약갱신청구권·전월세상한제·전월세신고제 세 가지예요', nums: [{ k: '계약갱신청구권', v: '세입자가 한 번 2년 더 살겠다고 요구할 수 있어요', s: '집주인이 직접 살 때 등 정해진 이유가 있으면 거절 가능' }, { k: '전월세상한제', v: '갱신할 때 보증금·월세는 5% 넘게 못 올려요' }, { k: '전월세신고제', v: '보증금 6천만 원 넘거나 월세 30만 원 넘는 계약은 30일 안에 신고' }],
        ex: '시행일은 서로 달라요 — 계약갱신청구권·전월세상한제는 2020년 7월 31일, 전월세신고제는 2021년 6월 1일(그날 이후 맺은 계약부터)이에요. 신고는 경기도를 뺀 도의 군 지역이면 대상이 아니고, 보증금·월세가 그대로인 갱신도 신고하지 않아요. 갱신 요구는 계약이 끝나기 6개월 전부터 2개월 전까지 해야 해요.', src: ['lease63', 'rtms62'] }) },
    /* 재산세 납부 시기(12/12 실제 화면 시험 일반 질문 '재산세는 언제 내요?' — 확인처만 안내해 불합격): 지방세법 제115조 납기 그대로 */
    { id: 'prop_due', sc: 'prop_tax', tool: true, when: f => /재산세/.test(f) && /(언제|납기|납부(기간|기한|시기|날)|몇월|고지서|나눠|[79]월)/.test(f) && !/(얼마|계산)/.test(f),
      make: () => ({ head: '재산세는 해마다 6월 1일에 가진 사람이 7월과 9월에 내요', nums: [{ k: '주택', v: '7월 16~31일에 절반 · 9월 16~30일에 절반', s: '한 해 세액이 20만 원 이하면 7월에 한 번에 낼 수 있어요' }, { k: '건물(주택 아닌 건축물)', v: '7월 16~31일' }, { k: '땅', v: '9월 16~30일' }, { k: '기준일', v: '매년 6월 1일 소유자에게 부과' }],
        ex: '고지서는 납기 시작 무렵 시·군·구청이 보내고, 위택스·은행 앱·가상계좌로 낼 수 있어요. 납기를 넘기면 가산세가 붙어요.', src: ['prop115'] }) },
    { id: 'stress_dsr', sc: 'loan_limit', when: f => /스트레스/.test(f) && /(dsr|금리|한도)/i.test(f),
      make: () => { const LR = root.JDJ_LOAN_RULES || (typeof require === 'function' ? require('./loan-rules.js') : null), m = LR ? LR.stressAdd('reg', 'var') : 3, l = LR ? LR.stressAdd('local', 'var') : 0.75;
        return { head: '스트레스 DSR = 대출 한도를 정할 때만 금리를 더 높게 가정하는 것', nums: [{ k: '수도권·규제지역(변동금리)', v: `실제 금리 + ${nn(m)}%p로 한도 계산` }, { k: '지방(변동금리)', v: `+ ${Math.round(l * 100) / 100}%p` }, { k: '내는 이자', v: '실제 금리 그대로(더 내지 않음)' }],
          ex: '연 소득으로 정해지는 한도(DSR 40%)가 줄어요. 고정금리 기간이 길수록 덜 더해요. 집값·연 소득을 알려 주시면 내 한도를 계산해 드려요.', src: ['fsc_dsr', 'loan'] }; } },
    { id: 'inherit', sc: 'gift_when', when: f => /(상속|물려받|돌아가(?:셨|신|실경우|시[면고는기]|셔서|심|실때|시게|신다면|실지도|실까|시기전))/.test(f) && !/(증여할까|증여와|증여랑|팔|양도)/.test(f),
      make: () => ({ head: '상속세는 공제가 커서 집 한 채면 안 낼 수도 있어요', nums: [{ k: '일괄공제', v: '5억 원(또는 기초공제 2억 + 인적공제)' }, { k: '배우자가 있으면', v: '배우자 상속공제 최소 5억 원(최대 30억 원)' }, { k: '세율', v: '과세표준 1억 이하 10% ~ 30억 초과 50%' }, { k: '신고 기한', v: '돌아가신 달 말일부터 6개월' }],
        ex: '집값은 보통 시가(비슷한 집 매매가)로 평가해요. 상속인·금융재산·빚에 따라 크게 달라지니 세무사와 꼭 확인하세요.', src: ['inherit'], ask: { key: 'any', t: '배우자가 계신가요? 집 시세와 다른 재산·빚을 대략 알려 주시면 공제로 줄어드는지 짚어 드려요.', why: '이걸 여쭤보는 이유: 배우자가 있으면 배우자 공제(최소 5억 원)가 더해져, 같은 재산이어도 상속세가 수억 원 달라질 수 있어요' } }) },
    { id: 'carryover', sc: 'transfer_tax', when: f => /(증여받|증여받은|물려받은)/.test(f) && /(팔|양도)/.test(f),
      make: () => ({ head: '배우자·부모에게 증여받은 집을 10년 안에 팔면 증여한 분이 산 값으로 양도세를 계산해요(이월과세)', nums: [{ k: '대상', v: '배우자·직계존비속에게 받은 집' }, { k: '기간', v: '2023년 이후 증여분 10년(그 전 증여분 5년)' }],
        ex: '이 경우 증여할 때 낸 증여세는 필요경비로 빼 줘요. 증여 시기와 보유 기간에 따라 달라지니 세무사와 확인하세요.', src: ['cgt97_2'] }) },
    { id: 'redev_member', sc: 'redev_stage', when: f => /조합원/.test(f) && /(지위|양도|자격|제한)/.test(f),
      make: () => ({ head: '투기과열지구에서는 일정 단계 뒤에 산 사람은 조합원이 못 돼요', nums: [{ k: '재건축', v: '조합설립인가 뒤에 사면 조합원 지위 없음' }, { k: '재개발', v: '관리처분계획인가 뒤에 사면 조합원 지위 없음' }, { k: '예외', v: '1세대 1주택 10년 보유·5년 거주 등(법 제39조)' }],
        ex: '조합원이 못 되면 새 아파트 대신 현금으로 정산받아요. 사기 전에 구역 단계와 예외를 구청·조합에 꼭 확인하세요.', src: ['redev39'] }) },
    { id: 'land_permit', sc: '', when: f => /(토지거래허가|토허)/.test(f),
      make: f => landPermitCard(f) },
    /* ── 부동산 종류별(상가·건물·토지·농지·오피스텔·법인) 세금·중개보수 — 대표 2026-12-10 22:27 '아파트·빌라·상가·단독·건물·토지 모든 경우'
       계산은 화면·내 비서 도구와 같은 공용 함수(tax/tax-engine.js acqTaxKind·cgtNonHouse, assets/loan-core.js brokerKind, assets/rent-core.js convCap).
       정답 대조 tools/accuracy-audit-test.js. 예전에는 상가 8억 취득세만 4.6% 고정 글이었고 농지도 4.6%(맞는 값 3.4%), 법인 아파트는 3%,
       상가·땅 양도세는 '집이 하나뿐인가요?'로, 상가·오피스텔 중개보수는 주택 요율이나 수익률 안내로 빠졌음. id 가 kind_ 로 시작하면 내 비서 계산 도구(calc_card)도 이 답을 씀 ── */
    { id: 'kind_corp_acq', sc: 'acq_tax', when: f => /법인/.test(f) && /취득세/.test(f) && /(아파트|빌라|다세대|연립|단독|다가구|주택|집)/.test(f),
      make: (f, t, M) => kindAcqCard('apt', M, { corp: true, over85: /(85㎡초과|85제곱미터초과|국민평형초과|대형)/.test(f) }) },
    { id: 'kind_acq', sc: 'acq_tax', when: f => /취득세/.test(f) && KIND_OF(f) && !/(아파트|빌라|다세대|연립|단독|다가구|주택|분양권|입주권)/.test(f),
      make: (f, t, M) => kindAcqCard(KIND_OF(f), M, {}) },
    { id: 'kind_cgt', sc: 'transfer_tax', when: (f, t, M) => /(양도세|양도소득세)/.test(f) && KIND_OF(f) && KIND_OF(f) !== 'offi' && !/(아파트|빌라|다세대|연립|단독|다가구|주택|분양권|입주권)/.test(f) && !(/비사업용/.test(f) && (M || []).length < 2),   // 금액 없는 '비사업용 토지 양도세'는 아래 land_cgt(기본세율 + 10%포인트) 안내로
      make: (f, t, M) => kindCgtCard(KIND_OF(f), f, t, M) },
    { id: 'kind_broker', sc: 'broker_fee', when: f => /(중개보수|복비|중개수수료|부동산수수료)/.test(f) && KIND_OF(f) && !/(아파트|빌라|다세대|연립|단독|다가구|주택)/.test(f),
      make: (f, t, M) => kindBrokerCard(KIND_OF(f), f, t, M) },
    /* 금액을 주고 전환율을 계산해 달라면 계산기(wolse_conv)로 — 이 안내 카드가 가로채 4.8% 계산이 사라지던 것(Codex 검토 PR #78) */
    { id: 'kind_conv', sc: '', when: (f, t, M) => /(전환율|전월세전환|월세로(바꾸|바꿀|전환)|보증금을월세로)/.test(f) && !((M || []).length >= 2 && /월세/.test(f)),
      make: (f) => { const C = RENTC(), comm = /(상가|점포|가게|사무실|근생|근린생활)/.test(f), r = C && C.convCap ? C.convCap(comm ? 'comm' : 'apt', 0) : null;
        return { head: comm ? '상가는 보증금을 월세로 바꿀 때 연 12%와 한국은행 기준금리 × 4.5배 중 낮은 비율까지만 받을 수 있어요' : '주택은 보증금을 월세로 바꿀 때 연 10%와 한국은행 기준금리 + 2%p 중 낮은 비율까지만 받을 수 있어요',
          nums: [{ k: '주택(아파트·빌라·단독·주거용 오피스텔)', v: '연 10%와 기준금리 + 2%p 중 낮은 쪽' }, { k: '상가(상가임대차법 적용)', v: '연 12%와 기준금리 × 4.5배 중 낮은 쪽' }, { k: '계산', v: '1년 월세 합계 ÷ 월세로 바꾼 보증금' }],
          ex: '계약 기간 중이나 갱신할 때 적용돼요. 새로 계약하는 집·점포는 서로 정하기 나름이에요. 상가는 환산보증금이 지역 기준을 넘으면 일부 조항이 적용되지 않을 수 있어요. 지금 기준금리는 한국은행 누리집에서 확인해 주세요.' + (r ? '' : ''),
          src: comm ? ['conv_comm', 'conv9'] : ['conv9', 'conv_comm'] }; } },
    { id: 'kind_prop', sc: '', when: f => /(재산세|보유세|종부세|종합부동산세)/.test(f) && KIND_OF(f) && KIND_OF(f) !== 'offi' && !/(아파트|빌라|다세대|연립|단독|다가구|주택)/.test(f),
      make: (f) => { const land = /(토지|땅|임야|나대지|농지|대지)/.test(f) && !/(상가|건물|빌딩)/.test(f);
        return { head: land ? '땅 보유세는 개별공시지가 × 면적에 70%를 곱해 재산세를 내고, 합계가 5억 원(나대지)·80억 원(건물 딸린 땅)을 넘으면 종부세도 내요' : '상가·건물 보유세는 건물과 땅을 나눠 계산해요 — 건물 0.25%, 땅은 별도합산 0.2~0.4%',
          nums: [{ k: '건물(상가·사무실)', v: '시가표준액 × 70% × 0.25%' }, { k: '건물 딸린 땅(별도합산)', v: '× 70% · 2억 이하 0.2% · 10억 이하 0.3% · 초과 0.4%' }, { k: '나대지·잡종지(종합합산)', v: '× 70% · 5천만 이하 0.2% · 1억 이하 0.3% · 초과 0.5%' },
            { k: '종부세(땅만)', v: '나대지 5억 원 초과 1~3% · 건물 딸린 땅 80억 원 초과 0.5~0.7%' }],
          ex: '상가 건물 자체에는 종부세가 없어요(주택·땅만). 재산세에 도시지역분 0.14%와 지방교육세(재산세의 20%)가 붙어요. 시가표준액·개별공시지가를 알려 주시면 계산해 드려요 — 매매가로는 계산하지 않아요.', src: ['prop111', 'comp'] }; } },
    { id: 'farm', sc: '', when: f => /(농지|밭|논|주말농장|텃밭)/.test(f) && /(사|구입|매수|조건|자격)/.test(f),
      make: () => ({ head: '농지를 사려면 농지취득자격증명을 받아야 해요', nums: [{ k: '주말·체험 영농', v: '세대원 합쳐 1,000㎡ 미만이면 가능' }, { k: '서류', v: '농지취득자격증명(시·구·읍·면) · 체험영농 계획서' }],
        ex: '농지는 거래 뒤 실제로 농사를 지어야 해요. 지역·면적에 따라 조건이 달라 시·군청 농지 담당과 확인하세요.', src: ['farm'] }) },
    /* 전세·월세로 '들어가기'(세입자 입장 돈 계산) — 매매 대출 한도로 읽어 집값을 되묻던 것(#89 남은 문제: '전세 보증금 2억이면 대출 포함해서 들어갈 수 있어요?').
       전세대출은 보증기관 보증 조건으로 보통 보증금의 80% 안 — 소득·신용·집 수·보증기관별 최대 금액으로 줄어들 수 있어 단정하지 않고 '보통 80% 가정'으로만 */
    /* calc #385: 상가·건물·토지·오피스텔 매수 / 월세 보증금·상가 임차 대출 질문 — 주택 매매 대출 한도로 계산하지 않고 확인 방법·조건부 안내(asst-deal-scope guide 와 같은 내용).
       전세 보증금으로 들어가는 계산('전세 3억 들어가려는데 전세대출 얼마')은 아래 rent_in(보통 80% 가정 계산) 그대로 */
    /* 금리가 오르면 이자가 얼마나 늘어요 — 부동산 종류와 상관없는 단순 이자 계산(대출 금액 × 오른 금리 ÷ 12, 이자만·변동금리 가정).
       상가·건물 대출 한도 차단(scope_loan)과 별개로 허용(ChatGPT 12/20 06:33 — MX029#2 '기존 대출 3천, 금리 오르면?'이 한도 차단에 같이 막혀 3천만 × 1% ÷ 12 = 월 2만 5천 원을 못 냄) */
    { id: 'rate_rise', sc: '', when: (f, t) => RATE_RISE_Q(f) && !!ratePrincipal(t),
      make: (f, t) => { const pr = ratePrincipal(t); if (!pr) return null;
        /* '4%에서 5%로'는 오른 폭 1%p(5%p 아님) — 운영 pr-test 12/20 loan-21 */
        const ft = /(\d+(?:\.\d+)?)\s*%\s*(?:에서|→|->|~)\s*(\d+(?:\.\d+)?)\s*%/.exec(t), fr = ft ? +ft[1] : null, to = ft ? +ft[2] : null;
        const pm = ft ? null : /(\d+(?:\.\d+)?)\s*(?:%\s*p|%\s*포인트|퍼센트\s*포인트|%포|프로\s*포인트|%)\s*(?:만|정도|쯤)?\s*(?:더\s*)?(?:오르|올라|인상|상승|뛰|오를)/.exec(t);
        const d = ft && to > fr && to - fr <= 10 ? Math.round((to - fr) * 100) / 100 : pm && +pm[1] > 0 && +pm[1] <= 10 ? +pm[1] : 1, P = pr.v;
        const W = w => { w = Math.round(w); const m = Math.floor(w / 10000), r = w % 10000; return r ? (m ? won(m).replace(/ 원$/, '') + ' ' : '') + r.toLocaleString('ko-KR') + '원' : won(m); };
        const mon = x => P * 10000 * x / 100 / 12;
        /* 시작 금리를 알고 월 상환액·원리금을 물으면 원리금 균등 월 상환액 차이도(기간은 말한 값 또는 30년 가정) */
        if (ft && to > fr && /(원리금|월\s*상환|상환액|매달\s*갚|월\s*납입)/.test(t)) { const ym = Array.from(String(t).matchAll(/(\d{1,2})\s*년/g)).find(x => +x[1] >= 2), y = ym ? +ym[1] : 30, n = y * 12;
          const pmt = r => { const i = r / 100 / 12; return P * 10000 * i / (1 - Math.pow(1 + i, -n)); }, A = pmt(fr), B = pmt(to);
          return { head: `대출 ${won(P)}, 금리가 연 ${fr}%에서 ${to}%로 오르면 월 상환액(${y}년 원리금 균등${ym ? '' : ' 가정'})이 약 ${W(A)}에서 ${W(B)}으로 한 달 약 ${W(B - A)} 늘어요`,
            nums: [{ k: `연 ${fr}% → ${to}%`, v: `월 ${W(A)} → ${W(B)}`, s: `${won(P)} · ${y}년 원리금 균등` }, { k: '늘어나는 돈', v: `한 달 약 ${W(B - A)} · 1년 약 ${W((B - A) * 12)}` }, { k: '이자만 낸다면', v: `한 달 약 ${W(mon(d))} 늘어요`, s: `${won(P)} × ${d}%p ÷ 12` }],
            ex: `${ym ? '' : '대출 기간을 말씀하지 않아 30년으로 계산했어요. '}남은 기간·상환 방식(원금 균등·거치)에 따라 늘어나는 금액이 달라져요. 변동금리 적용 시점과 가산금리는 대출 약정서에서 확인하세요.`, src: [] }; }
        return { head: `대출 ${won(P)}이면 금리가 ${d}%p 오를 때 이자가 한 달 약 ${W(mon(d))}(1년 약 ${W(mon(d) * 12)}) 늘어요`,
          nums: [{ k: `${d}%p 오르면`, v: `한 달 약 ${W(mon(d))} · 1년 약 ${W(mon(d) * 12)}`, s: `${won(P)} × ${d}% ÷ 12 — 이자만 기준` }].concat([0.5, 1, 2].filter(x => x !== d).map(x => ({ k: `${x}%p 오르면`, v: `한 달 약 ${W(mon(x))}`, s: '같은 식' }))),
          ex: `${pm ? '' : '오르는 폭을 말씀하지 않아 1%p로 계산했어요. '}변동금리이고 이자만 낸다고 가정한 값이에요 — 원리금을 함께 갚는 중이면 남은 기간에 따라 늘어나는 금액이 조금 달라지고, 고정금리라면 고정 기간 동안은 그대로예요. 실제 금리 변동 주기와 가산금리는 대출 약정서에서 확인하세요.`, src: [] }; } },
    { id: 'scope_loan', sc: '', when: (f, t) => LOAN_Q(f) && !!scopeOfText(t) && !(RENT_IN(f) && !/(월세|반전세)/.test(f) && !/(상가|점포|가게|사무실|건물|빌딩)/.test(f)),
      make: (f, t) => { const DS = DSC(), st = scopeOfText(t); if (!DS || !st) return null; const g = DS.guide(st, 'loan_limit'), v = g.value;
        return { head: v.head, nums: v.nums.filter(n => n.k !== '고친 금액').slice(0, 5).concat(v.nums.filter(n => n.k === '고친 금액').slice(-1)).map(n => Object.assign({ k: n.k, v: n.v }, n.s ? { s: n.s } : {})), ex: (g.assume || []).concat([v.nums.some(n => /버팀목\).*기준상 최대/.test(n.k)) ? '버팀목 금액은 주택도시기금 공식 기준(보증금 비율·지역 한도)으로 계산한 상한이고, 은행 전세대출 한도는 심사 전에는 정할 수 없어 지어내지 않아요.' : '한도 숫자는 은행 심사 전에는 정할 수 없어 지어내지 않아요.']).join(' '), src: g.scope === 'nonhouse' && st.kind !== 'land' ? ['fsc_rti'] : g.scope === 'lease' ? ['hug'] : [], scope: g.scope }; } },
    { id: 'rent_in', sc: 'wolse_conv', when: (f, t) => RENT_IN(f) && (/전세(자금)?대출(한도|얼마|받으면|받을|가능)/.test(f) || (extract(t, { sgg: [], sido: [] }).moneys || []).some(m => m.role === 'dep')),
      make: (f, t) => { const M = extract(t, { sgg: [], sido: [] }).moneys || [];
        const dep = (M.find(m => m.role === 'dep') || {}).v || 0, cm = M.find(m => m.role === 'cash'), cash = cm ? cm.v : null;
        const wr = /월세/.test(f) ? (/월세(?:는|은|가|이)?(\d[\d,]*)(?:만)?/.exec(f.replace(/보증금\d[\d,]*(?:억|천|만)*원?/g, '')) || [])[1] : null, wm = wr ? +String(wr).replace(/,/g, '') : 0;
        if (!dep) return { head: '전세대출은 보통 전세 보증금의 80%까지예요', nums: [{ k: '보통 한도', v: '보증금의 80%' }, { k: '내 돈', v: '보증금의 20% 이상' }],
          ex: '보증기관(주택도시보증공사·한국주택금융공사 등) 보증 조건으로 정해져서 소득·신용·지금 가진 집·보증기관별 최대 금액에 따라 줄어들 수 있어요. 최종 한도는 은행에서 확인하세요.', src: ['hug'],
          ask: { t: '들어가려는 전세 보증금은 얼마인가요?', why: '이걸 여쭤보는 이유: 보증금에 따라 필요한 대출과 내 돈이 정해져요' } };
        if (wm > 0 && wm < 1000) {   // 월세 — 처음 필요한 돈 = 보증금 + 첫 달 월세
          const first = dep + wm;
          return { head: cash != null ? (cash >= first ? `현금 ${won(cash)}이면 보증금 ${won(dep)}·월세 ${won(wm)}짜리에 바로 들어갈 수 있어요` : `보증금 ${won(dep)}·월세 ${won(wm)}이면 처음에 ${won(first)}이 필요해서 현금 ${won(cash)}으로는 ${won(first - cash)} 모자라요`)
              : `보증금 ${won(dep)}·월세 ${won(wm)}이면 처음에 약 ${won(first)}(보증금 + 첫 달 월세)이 필요해요`,
            nums: [{ k: '보증금', v: won(dep) }, { k: '매달 월세', v: won(wm), s: '관리비는 따로' }, { k: '1년 월세', v: won(wm * 12) }],
            ex: '중개보수·이사비는 따로예요. 보증금을 지키려면 계약 전 등기부등본(선순위 대출)·전입신고·확정일자를 꼭 확인하세요. 전세와 비교하려면 전세 보증금을 함께 알려 주세요.', src: ['lhd11'] };
        }
        /* 고액 보증금(engine #367 12/19 MX022 — '12억 전세 대출'에 '보통 80%인 9억 6,000만 원'): 보증금이 7억 원을 넘으면 주택도시보증공사·한국주택금융공사 보증 대상
           보증금 상한(수도권 7억·그 밖 5억 — reg-insight.js 근거 2026-11-25)을 넘어 보증금 비율 한도를 그대로 받을 수 없음 → 80% 금액을 한도처럼 계산하지 않음 */
        if (dep > 70000) return { head: `전세 ${won(dep)}은 보증금 비율(80%)대로 전세대출이 나온다고 보기 어려워요 — 정책 전세대출(버팀목: 신혼·신생아 가구를 포함해도 수도권 보증금 5억 원 이하) 대상이 아니고, 은행 전세대출도 보증기관 보증 대상 보증금(수도권 7억 원·그 밖 5억 원 이하)을 넘어요`,
          nums: [{ k: '전세 보증금', v: won(dep) }, { k: '정책 전세대출(버팀목)', v: '대상 아님', s: '일반 수도권 3억 원(그 밖 2억 원)·신혼 4억 원·신생아 5억 원 이하' }, { k: '보증기관 보증(주택도시보증공사·한국주택금융공사)', v: '보증금 상한 넘음', s: '수도권 7억 원·그 밖 5억 원 이하' }],
          ex: '이 금액대는 보증금 대부분을 자기 돈으로 준비하거나, 서울보증보험 보증 상품·신용대출 등 은행별 개별 심사로 확인해야 해요(주택 종류·소득·가진 집에 따라 달라요). 최종 한도는 은행에서 확인하세요.', src: ['hug', 'lhd11'] };
        const max = Math.round(dep * 0.8), own = dep - max;
        const over = dep > 50000 ? ' 보증금이 5억 원을 넘으면 정책 전세대출(버팀목)은 신혼·신생아 가구도 대상이 아니에요.' : dep > 30000 ? ' 보증금이 3억 원을 넘으면 일반 버팀목(수도권 3억·그 밖 2억 원 이하)은 대상이 아니고, 신혼부부(수도권 4억 원)·신생아 가구(5억 원)는 해당될 수 있어요.' : '';
        const head = cash == null ? `전세 ${won(dep)}이면 전세대출은 보통 보증금의 80%인 ${won(max)}까지라 내 돈이 최소 ${won(own)} 필요해요`
          : cash >= dep ? `현금 ${won(cash)}이면 전세 ${won(dep)}에 대출 없이 들어갈 수 있어요`
          : dep - cash <= max ? `전세 ${won(dep)}이면 현금 ${won(cash)}에 전세대출 ${won(dep - cash)}을 더해 들어갈 수 있어요(보통 한도 80% ${won(max)} 안)`
          : `전세 ${won(dep)}은 전세대출이 보통 80%(${won(max)})까지라 현금 ${won(cash)}으로는 ${won(own - cash)} 모자라요`;
        return { head, nums: [{ k: '전세 보증금', v: won(dep) }, { k: '전세대출 보통 한도', v: won(max), s: '보증금의 80% 가정' }, cash != null && cash < dep ? { k: '필요한 대출', v: won(dep - cash) } : { k: '내 돈 최소', v: won(own) }],
          ex: '전세대출 한도는 보증기관(주택도시보증공사·한국주택금융공사 등) 보증 조건으로 정해져서, 소득·신용·지금 가진 집(집이 있으면 막히거나 줄 수 있음)·보증기관별 최대 금액에 따라 80%보다 적을 수 있어요.' + over + ' 최종 한도는 은행에서 확인하세요. 중개보수·이사비는 따로예요.', src: ['hug', 'lhd11'] };
      } },
    /* 상가·건물·오피스텔(주택 아님) 취득세 — 주택 세율(1~3%)로 계산하던 것(engine #278: '상가 8억 취득세'가 2.33%·'오피스텔 3억 취득세'가 1%) */
    { id: 'biz_acq', sc: 'acq_tax', when: f => /(상가|건물|빌딩|근생|근린생활|오피스텔|공장|창고|사무실|지식산업센터)/.test(f) && /취득세/.test(f) && !/(아파트|빌라|다세대|연립|단독|다가구|주택|분양권|입주권)/.test(f.replace(/무주택\S*/g, '')),
      make: (f, t, M) => { const p = M.length ? M[0].v : 0; const nm = /오피스텔/.test(f) ? '오피스텔' : /(공장|창고)/.test(f) ? '공장·창고' : /(건물|빌딩)/.test(f) ? '건물' : /(사무실|지식산업센터)/.test(f) ? '사무실' : '상가';
        return { head: p ? `${nm}(주택 아님) ${won(p)}을 사면 취득세 등 약 ${won(Math.round(p * 0.046))}이에요(4.6%)` : `${nm}(주택 아님)을 사면 취득세 등 4.6%예요`, nums: [{ k: '취득세', v: '4%' }, { k: '농어촌특별세', v: '0.2%' }, { k: '지방교육세', v: '0.4%' }],
          ex: `${nm === '오피스텔' ? '오피스텔은 주거용으로 써도 살 때는 주택 세율(1~3%)이 아니라 4.6%예요. 다만 주거용으로 쓰면 다른 집을 살 때·팔 때 주택 수에 들어갈 수 있어요. ' : ''}건물분 부가가치세(사업자 간 거래)·중개보수는 따로예요. 과밀억제권역 안 본점 사업용 등 중과 대상은 세율이 높아지니 구청 세무과·세무사에게 확인하세요.`, src: ['acq11'] }; } },
    { id: 'land_acq', sc: 'acq_tax', when: f => /(임야|토지|땅|농지|대지)/.test(f) && /취득세/.test(f),
      make: (f, t, M) => { const p = M.length ? M[0].v : 0;
        return { head: p ? `땅(주택 아님) ${won(p)}을 사면 취득세 등 약 ${won(Math.round(p * 0.046))}이에요(4.6%)` : '땅(주택 아님)을 사면 취득세 등 4.6%예요', nums: [{ k: '취득세', v: '4%' }, { k: '농어촌특별세', v: '0.2%' }, { k: '지방교육세', v: '0.4%' }],
          ex: '농지는 2년 이상 직접 농사지은 사람이 사면 줄어들고, 주택은 1~3%로 달라요. 정확한 세액은 구청 세무과·세무사에게 확인하세요.', src: ['acq11'] }; } },
    /* ── 청약 개념 ── */
    /* 청약통장 개수(12/12 실제 화면 시험 — AI 가 '여러 개 가입할 수 있다'고 틀림): 주택청약종합저축은 전 금융기관 1인 1계좌 */
    { id: 'cy_one', sc: '', tool: true, when: f => /(청약통장|주택청약종합저축|청약저축)/.test(f) && /(하나만|한개|1개|여러개|두개|2개|몇개|더만들|추가로|또만들)/.test(f),
      make: () => ({ head: '주택청약종합저축은 한 사람이 모든 은행을 통틀어 한 계좌만 가질 수 있어요', nums: [{ k: '가입 개수', v: '1인 1계좌(모든 금융기관 합쳐서)' }, { k: '은행을 바꾸려면', v: '옮기는 제도가 없어 해지 후 새로 가입 — 가입 기간·납입 인정이 처음부터' }],
        ex: '그래서 오래된 통장은 해지하지 말고 유지하는 게 보통 유리해요. 청약저축·청약예금·청약부금(옛 통장)은 2015년 9월부터 새로 가입할 수 없어요.', src: ['cy_rule'] }) },
    { id: 'cy_newly', sc: 'cy_where', when: f => /(신혼|결혼).{0,6}(특별공급|특공)/.test(f) || /(특별공급|특공).{0,6}(신혼)/.test(f) || /(일반공급|특별공급|특공).{0,12}(유리|뭐가|어느)/.test(f),
      make: () => ({ head: '특별공급은 가점이 아니라 자격으로 뽑아요 — 신혼부부는 혼인 7년 이내 무주택이면 넣을 수 있어요', nums: [{ k: '신혼부부 특별공급', v: '혼인 7년 이내 · 무주택 · 소득·자산 기준(공고마다 표)' }, { k: '일반공급', v: '가점(무주택 기간·부양가족·통장 기간 84점) 또는 추첨' }, { k: '같은 단지', v: '특별공급과 일반공급 둘 다 넣을 수 있어요(특별공급 먼저 발표)' }],
        ex: '가점이 낮으면 특별공급·추첨제 물량이 기회예요. 생년월일·혼인신고일·부양가족·통장 가입일을 알려 주시면 가점도 계산해 드려요.', src: ['cy_spec', 'cy_rule'] }) },
    { id: 'cy_first', sc: 'cy_where', when: f => /생애최초/.test(f) && /(특별공급|특공)/.test(f),
      make: () => ({ head: '생애최초 특별공급은 소득 기준이 있어요', nums: [{ k: '소득', v: '도시근로자 월평균소득 기준 이하(공고문 표 — 맞벌이·1인 가구 기준 다름)' }, { k: '그 밖', v: '세대원 모두 집을 가진 적 없음 · 소득세 5년 이상 납부' }],
        ex: '정확한 소득 기준선은 공고마다 표로 나와요. 청약홈 공고문에서 확인하세요.', src: ['cy_spec', 'cy'] }) },
    { id: 'cy_parent', sc: 'cy_where', when: f => /부양가족/.test(f) && /(부모|어머니|아버지|조부모)/.test(f),
      make: () => ({ head: '부모님은 3년 이상 같은 주민등록등본에 올라 있어야 부양가족이에요', nums: [{ k: '부모·조부모', v: '최근 3년 이상 같은 등본 + 실제로 함께 거주' }, { k: '30세 이상 미혼 자녀', v: '지금 1년 이상(2027.11.25 이후 공고는 3년 이상)' }],
        ex: '부모님이나 그 배우자가 집을 가지고 있으면 부양가족으로 못 넣어요. 당첨 뒤 건강보험 요양급여 내역 등으로 실제 거주를 확인해요.', src: ['cy_1635', 'cy_rule'] }) },
    /* 일반공급(민영) 가점제·추첨제 — 실제 AI 시험 12/10 J02 '일반공급은?'에 rule_info 가 nomatch 라 가점·추첨을 말하지 못하던 것.
       비율은 chungyak/cy-engine.js lottery()와 같은 값(주택공급에 관한 규칙 제28조 제2항·제4항·제8항) — 시험 tools/asst-speed-live-test.js 가 두 곳이 같은지 확인 */
    /* 가점 매기는 법(#982 G03 '청약 가점은 어떻게 매겨져요?'에 점수표가 없다고 답함): 주택공급에 관한 규칙 별표 1 가점제 적용기준 — chungyak 계산기와 같은 84점 만점 */
    { id: 'cy_score_table', sc: 'cy_where', tool: 1, when: f => /가점/.test(f) && /(어떻게(?:매|계산|정|산정|돼|되)|매기는|매겨|계산법|계산방법|계산하는|점수표|배점|만점|항목|기준표|뭐예요|뭐야|뭔가요|무엇)/.test(f) && !/(몇점이|커트라인|당첨가점|내가점|제가점|무주택\d|부양가족\d|\d+명|\d+년)/.test(f),
      make: () => ({ head: '청약 가점은 무주택 기간·부양가족·통장 가입 기간 세 가지를 더한 점수예요(84점 만점)',
        nums: [{ k: '무주택 기간(최대 32점)', v: '1년 미만 2점, 1년마다 2점씩 더해 15년 이상이면 32점' }, { k: '부양가족 수(최대 35점)', v: '0명 5점, 한 명마다 5점씩 더해 6명 이상이면 35점' }, { k: '청약통장 가입 기간(최대 17점)', v: '6개월 미만 1점 · 6개월~1년 2점 · 1년부터 해마다 1점씩 더해 15년 이상이면 17점', s: '배우자 통장 기간도 절반을 인정해 3점까지 더해요(합쳐서 17점까지)' }],
        ex: '무주택 기간은 만 30세(그 전에 결혼했으면 혼인신고일)부터 세요. 생년월일·결혼 여부·부양가족 수·통장 가입일을 알려 주시면 점수를 계산해 드려요.', src: ['cy_rule', 'cy'] }) },
    { id: 'cy_general', sc: 'cy_where', tool: 1, when: f => /일반\s*공급/.test(f) && !/(특별공급|특공).{0,6}(자격|조건|되|돼|가능)/.test(f),
      make: () => ({ head: '일반공급은 가점제와 추첨제로 뽑아요 — 면적과 지역마다 나누는 비율이 달라요',
        nums: [{ k: '투기과열지구', v: '60㎡ 이하 가점제 40%·추첨제 60% · 60~85㎡ 가점제 70%·추첨제 30% · 85㎡ 초과 가점제 80%·추첨제 20%' },
          { k: '청약과열지역(조정대상지역)', v: '60㎡ 이하 가점제 40%·추첨제 60% · 60~85㎡ 가점제 70%·추첨제 30% · 85㎡ 초과 가점제 50%·추첨제 50%' },
          { k: '그 밖의 지역', v: '85㎡ 이하 가점제 40% 이하(시장·군수·구청장 공고)·나머지 추첨제 · 85㎡ 초과 추첨제 100%' },
          { k: '가점(최대 84점)', v: '무주택 기간 32점 · 부양가족 35점 · 청약통장 가입 기간 17점' },
          { k: '무주택 우선', v: '규제지역·수도권·광역시는 추첨 물량의 75%를 무주택 세대에 먼저 공급' }],
        ex: '같은 단지라도 면적대마다 가점제·추첨제 몫이 달라서, 가점이 낮으면 추첨제 비율이 큰 면적대가 기회예요. 1순위 조건(청약통장 가입 기간·예치금)과 단지별 정확한 비율은 입주자모집공고에서 확인하세요.', src: ['cy_rule', 'cy'] }) },
    /* 갈아타기 세금 — 파는 집 양도세 + 사는 집 취득세(실제 AI 시험 12/10 J04 '세금까지 빼면?'이 소득 되묻기로 빠지던 것) */
    { id: 'switch_tax', sc: 'temp2', tool: 1, when: f => /(갈아타|팔고|팔아서|판돈|매도하고|처분하고)/.test(f) && /(세금|양도세|양도소득세|취득세)/.test(f),
      make: () => ({ head: '갈아탈 때 세금은 두 가지예요 — 파는 집 양도세와 사는 집 취득세',
        nums: [{ k: '파는 집 양도세', v: '1세대 1주택 2년 보유(살 때 조정대상지역이었으면 2년 거주)면 12억 원까지 비과세 · 넘는 부분만 과세' },
          { k: '먼저 사고 나중에 팔면', v: '일시적 2주택 — 새 집 잔금일부터 3년 안(두 집 모두 조정대상지역이고 2026.8.4 이후 새 집을 샀으면 2년)에 팔아야 비과세' },
          { k: '사는 집 취득세', v: '1주택 기준 집값의 1~3%(6억 원 이하 1% · 9억 원 초과 3%) + 지방교육세 등' },
          { k: '기한을 넘기면', v: '양도세 비과세가 안 되고, 새 집 취득세는 중과세율(8%)과의 차액을 다시 내요' }],
        ex: '양도세는 판 값 − 산 값(필요경비 포함)으로 계산해서, 파는 집을 산 때·산 가격·실제로 산 기간·세대 집 수를 알면 금액을 낼 수 있어요. 최종 금액은 세무사와 확인하세요.', src: ['cgt_law', 'cgt155', 'tmp26', 'acq11', 'acq13_2'] }) },
    /* 청약 당첨 뒤 계약금·중도금·잔금(실제 AI 대량 시험 12/10 M1225 — 계산기가 가점용 생년월일을 되묻던 것). 비율은 공고마다 달라 '보통'으로만, 정확한 값은 입주자모집공고 */
    { id: 'cy_pay', sc: 'cy_where', tool: 1, when: f => /(청약|분양|당첨)/.test(f) && /(계약금|중도금|잔금)/.test(f) && !/(가점|몇점)/.test(f),
      make: () => ({ head: '청약 당첨 뒤에는 분양가를 보통 계약금·중도금·잔금 세 번에 나눠 내요 — 비율은 단지 공고마다 달라요',
        nums: [{ k: '계약금', v: '보통 분양가의 10~20% — 당첨 뒤 계약 기간(공고에 적힌 날짜)에 현금으로' }, { k: '중도금', v: '보통 분양가의 60% 안팎을 공사 기간에 여러 번 — 중도금 대출(집단대출)을 받는 경우가 많아요' }, { k: '잔금', v: '보통 20~30% — 입주할 때(주택담보대출로 바꾸는 경우가 많아요)' }],
        ex: '예를 들어 분양가 8억 원에 계약금 10%면 계약할 때 8천만 원이 필요해요. 단지 이름을 알려 주시면 그 공고의 계약 일정을 찾아볼게요. 정확한 비율과 날짜는 입주자모집공고에서 확인하세요.', src: ['cy_rule', 'cy'] }) },
    /* 비사업용 토지 양도세(실제 AI 대량 시험 12/10 M2329 — 주택 계산기가 '집이 하나뿐인가요'를 되묻던 것). 소득세법 제104조 제1항 제8호·제95조 제2항 */
    { id: 'land_cgt', sc: 'transfer_tax', tool: 1, when: f => /(토지|땅|임야|농지|나대지)/.test(f) && /(양도세|양도소득세|팔면세금|팔때세금)/.test(f),
      make: () => ({ head: '비사업용 토지는 양도세 기본세율(6~45%)에 10%포인트를 더해 계산해요',
        nums: [{ k: '세율', v: '기본세율 6~45% + 10%포인트(16~55%) — 지방소득세(양도세의 10%)는 따로' }, { k: '장기보유특별공제', v: '3년 이상 보유하면 1년에 2%씩, 최대 30%(15년)' }, { k: '짧게 보유', v: '1년 미만 50% · 2년 미만 40% — 가산 세율로 계산한 세액과 비교해 큰 쪽' }],
        ex: '사업용인지(농지는 직접 농사·거주 요건 등)는 보유 기간 중 실제 쓰임으로 정해져요. 산 값·판 값·보유 기간을 알려 주시면 차익 기준으로 설명해 드릴게요. 최종 판단은 세무사와 확인하세요.', src: ['cgt_law'] }) },
    /* 계약갱신 인상 한도 — 실제 AI 대량 시험 12/10 M1081: 계산기가 만기일만 되묻고 '5%'가 근거 없는 숫자로 빠져 답이 '다만 …'으로 시작하던 것(주택임대차보호법 제7조 제2항) */
    { id: 'renew_cap', sc: '', tool: 1, when: f => /(갱신|재계약|계약연장)/.test(f) && /(얼마|몇|올릴|올려|인상|상한|퍼센트|%)/.test(f),
      make: (f, t, M) => { const dep = M.length ? M[0].v : 0;
        return { head: '계약갱신요구권을 쓰면 보증금·월세는 5%까지만 올릴 수 있어요',
          nums: [{ k: '인상 상한', v: '5%(지자체 조례로 더 낮게 정할 수 있음)' }].concat(dep > 0 ? [{ k: '이 보증금이면', v: `최대 ${won(Math.floor(dep * 0.05))} 올라 ${won(Math.floor(dep * 1.05))}까지` }] : []).concat([{ k: '요구 기간', v: '계약 만기 6개월 전부터 2개월 전까지' }, { k: '갱신 뒤 기간', v: '2년(세입자는 언제든 해지 통보 가능, 3개월 뒤 효력)' }]),
          ex: '갱신요구권은 한 번만 쓸 수 있고, 집주인이나 직계가족이 직접 살겠다고 하면 거절될 수 있어요. 서로 합의해 새로 계약하면 5% 상한이 적용되지 않을 수 있어요.', src: [] }; } },
    /* 부동산 실거래 신고 기한 — M2917(부동산 거래신고 등에 관한 법률 제3조) */
    { id: 'rt_report', sc: '', tool: 1, when: f => /(실거래|거래|매매)신고/.test(f) && /(기한|언제|며칠|기간|늦)/.test(f),
      make: () => ({ head: '부동산 매매 계약은 계약한 날부터 30일 안에 실거래 신고를 해요',
        nums: [{ k: '신고 기한', v: '계약일부터 30일 이내' }, { k: '누가', v: '중개사를 통하면 중개사가, 직거래면 사는 사람·파는 사람이 함께' }, { k: '계약 해제·무효·취소', v: '확정된 날부터 30일 이내 해제 신고' }],
        ex: '늦거나 신고하지 않으면 과태료가 붙어요. 주택 전월세 계약은 따로 계약일부터 30일 안에 임대차 신고(보증금 6천만 원 초과 또는 월세 30만 원 초과 등)를 해요. 신고는 부동산거래관리시스템이나 시·군·구청에서 해요.', src: [] }) },
    /* 대출 금액으로 한 달 이자·원리금 — M1681 '대출 4억 받으면 한 달 이자 얼마'를 계산기가 4억 집으로 읽던 것. 금리는 말하지 않으면 계산기 가정과 같은 연 4% */
    { id: 'loan_pay', sc: '', tool: 1, when: (f, t, M) => /대출/.test(f) && M.length > 0 && /(이자|원리금|월상환|매달|한달|달마다|갚)/.test(f) && !/(집값|매매가|아파트|짜리|사면|살때)/.test(f) && !!loanPrincipal(t),
      /* calc #385 H1(ChatGPT 12/20 03:33): '기존 대출 1년 원리금이 600만 원이에요'를 '600만 원을 연 4%로 빌리면…·1년 상환 51만'으로 읽던 것 —
         원금은 금액 역할 공용 표(asst-deal-scope principalOf)로: 1년 원리금·매달 납입액·소득·월세 등은 원금이 아님. 기간은 대출 기간(2년 이상)만 — '1년 원리금·1년에'의 1년은 기간이 아님,
         금리는 말한 값(새 대출 금리 > 기존 대출 금리) 또는 대출 계산기 엔진 기본 가정(계산 카드·AI 도구와 같은 값) */
      make: (f, t, M) => { const pr = loanPrincipal(t); if (!pr) return null;
        const P = pr.v, RT = DSC() && DSC().ratesOf ? DSC().ratesOf(t) : { nw: null, old: null }, given = RT.nw != null ? RT.nw : RT.old, r = given != null ? given : DEF_RATE();
        const ym = Array.from(String(t).matchAll(/(\d{1,2})\s*년(?!\s*(?:에(?![가-힣])|에\s|차|째|전|후|뒤|된|됐|지났|이상|넘|부터))/g)).find(x => +x[1] >= 2), y = ym ? +ym[1] : 30, i = r / 100 / 12, n = y * 12;
        const io = Math.round(P * i), pmt = Math.round(P * i / (1 - Math.pow(1 + i, -n))), eq1 = Math.round(P / n + P * i);
        return { head: `${won(P)}을 연 ${r}%로 빌리면 이자만 한 달 약 ${won(io)}이에요`,
          nums: [{ k: '이자만 낼 때', v: `한 달 약 ${won(io)}`, s: `${won(P)} × ${r}% ÷ 12` }, { k: `원리금 균등 ${y}년`, v: `한 달 약 ${won(pmt)}`, s: '원금+이자를 매달 같은 금액으로' }, { k: `원금 균등 ${y}년 첫 달`, v: `약 ${won(eq1)}`, s: '갚을수록 줄어요' }],
          ex: given != null ? '실제 금리·상환 방식은 은행에서 확인하세요.' : `금리를 말씀하지 않아 집예보 계산기 가정과 같은 연 ${r}%로 계산했어요. 실제 적용 금리를 알려 주시면 다시 계산해요.`, src: [] }; } },
    /* ── 일시적 2주택 일반 규칙(날짜 없이 물을 때) ── */
    { id: 'temp2_over', sc: 'temp2', when: f => /일시적/.test(f) && /(넘기|지나|못팔|기한넘|어기)/.test(f),
      make: () => ({ head: '처분 기한을 넘기면 예전 집 비과세를 못 받고, 취득세도 다시 매겨져요', nums: [{ k: '양도세', v: '1주택 비과세 대신 과세(조정대상지역이면 다주택 중과도 가능)' }, { k: '취득세', v: '새 집을 1주택 세율로 냈다면 중과세율(8%)과의 차액 추징' }],
        ex: '기한은 새 집 잔금일부터 3년(두 집 모두 조정대상지역이고 2026.8.4 이후 새 집을 샀으면 2년)이에요. 날짜를 알려 주시면 정확한 마감일을 계산해 드려요.', src: ['cgt155', 'tmp26', 'acq13_2'] }) },
    { id: 'temp2_rule', sc: 'temp2', when: f => /일시적/.test(f) && /(몇년|언제까지|기한)/.test(f) && !/\d{4}년/.test(f),
      make: () => ({ head: '일시적 2주택은 새 집 잔금일부터 3년 안(조정→조정은 2년)에 예전 집을 팔아야 비과세예요', nums: [{ k: '기본', v: '새 집 잔금일부터 3년' }, { k: '두 집 모두 조정대상지역', v: '2026.8.4 이후 새 집을 샀으면 2년(그 전 계약분은 3년)' }, { k: '그 밖 조건', v: '예전 집을 산 뒤 1년 지나 새 집을 사야 함' }],
        ex: '예전 집·새 집을 산 날(잔금일)을 알려 주시면 마감일을 계산해 드려요.', src: ['cgt155', 'tmp26'], ask: { key: 'acq', t: '예전 집과 새 집을 산 날(잔금일)이 언제인가요?', why: '이걸 여쭤보는 이유: 새 집 잔금일부터 기한(2~3년)을 세고, 예전 집을 산 지 1년이 지나야 특례가 돼서 두 날짜로 마감일이 정해져요' } }) },
    /* ── 주택연금 ── */
    { id: 'info_pension', sc: '', when: f => /주택연금/.test(f), make: (f, t) => pensionCard(t) }
  ];
  /* 주택연금 문장 읽기(engine #143 S51·S52·S55): 본인·배우자 나이를 따로, 배우자 없음, 공시가격 조회 경로, 계속 거주 조건 */
  const RE_SPOUSE = /(배우자|남편|아내|와이프|집사람|부인)/;
  function pensionRead(t) {
    /* 배우자 말과 나이 사이 시점 말('남편은 지금 만 55세'·'남편은 다음 달에 만 55세') 허용 · 배우자 나이가 든 절이 다가올 시점('내년에 남편은 만 55세가 돼요')이면 지금 나이로 쓰지 않음(engine #248 PR #311, asst-topics spouseAge 와 같은 규칙) */
    const s = String(t || ''), sp = /(배우자|남편|아내|와이프|집사람|부인|신랑)\S{0,3}\s*(?:(?:지금|현재|올해|이미|벌써|내년|다음\s*(?:달|해|주)|내달|곧|(?:(?:\d+|한|두|세|석|네|넉|다섯|여섯|일곱|여덟|아홉|열|몇)\s*(?:일|주일?|달|개월|년)|반\s*년|보름|열흘|며칠|일주일)\s*(?:뒤|후))\S{0,2}\s*(?:생일\S{0,2}\s*)?)?(?:나이\S{0,2}\s*)?(?:만\s*)?(\d{2,3})\s*(?:세|살)/.exec(s);
    const spCl = sp ? (s.split(/(?<!\d)[.。]+\s*|[.。]+(?!\d)\s*|[!?！？]+\s*|\s*\n+\s*|는데|지만|[,，;]\s*|고\s+/).find(c => c && c.indexOf(sp[2]) >= 0 && /(배우자|남편|아내|와이프|집사람|부인|신랑)/.test(c)) || sp[0]) : '';
    const spFut = !!sp && /(내년|다음\s*(?:달|해|주)|내달|곧|(?:\d+|한|두|세|석|네|넉|다섯|여섯|일곱|여덟|아홉|열|몇|반|보름|열흘|며칠|일주일)\s*(?:일|주일?|달|개월|년)?\s*(?:뒤|후|있으면|지나면)|되면|될\s*(?:거|예정))/.test(spCl) && !/(지금|현재|아직|올해|이번|이미|벌써)/.test(spCl);
    /* 같은 배우자 나이를 지난·지금·다가올 때로 여러 번 말하면(engine #248 PR #324) 비서 주제 읽기(asst-topics spouseAge — 채팅 화면에 먼저 실림)와 같은 답: 지금 절 > 다가올 절 > 지난 절, 배우자 나이 절은 모두 빼고 본인 나이 */
    const AT = (typeof root !== 'undefined' && root && root.JDJ_ATOPIC) || (typeof module !== 'undefined' && module.exports ? (() => { try { return require('./asst-topics.js'); } catch (e) { return null; } })() : null);
    const SA = AT && AT.spouseAge ? AT.spouseAge(s) : null;
    if (SA) { const a2 = AT.ageOf(SA.rest);
      return { age: a2, sp: SA.fut ? null : SA.sp, spFut: SA.fut ? SA.sp : null, single: false,
        where: /공시\s*가격/.test(s) && /(어디|조회|확인|찾|모르|몰라|알\s*수)/.test(s),
        stay: /(계속|그대로|평생|이\s*집에서)\s*(살|거주|머물)|이사\s*(안|않|없이)|팔지\s*(않|말)|안\s*팔/.test(s) }; }
    const rest = sp ? s.replace(sp[0], ' ') : s, ag = /(?:만\s*)?(\d{2,3})\s*(세|살)/.exec(rest);
    const single = /(배우자|남편|아내)\S{0,3}\s*(?:는|은|가|이)?\s*(없|안\s*계|사별|이혼)|혼자\s*(살|사|예요|에요|이에요|입니다)|미혼|독신|싱글|1인\s*가구/.test(s);
    return { age: ag ? +ag[1] : null, sp: sp && !spFut ? +sp[2] : null, spFut: sp && spFut ? +sp[2] : null, single: single && !sp,
      where: /공시\s*가격/.test(s) && /(어디|조회|확인|찾|모르|몰라|알\s*수)/.test(s),
      stay: /(계속|그대로|평생|이\s*집에서)\s*(살|거주|머물)|이사\s*(안|않|없이)|팔지\s*(않|말)|안\s*팔/.test(s) };
  }
  function pensionCard(t) {
    const M0 = (extract(t, {}) || {}).money || {}, pub = M0.pub || (M0.price >= 10000 ? M0.price : null), P = pensionRead(t), age = P.age;
    const mine = [];
    if (pub != null) mine.push({ k: '내 집', v: pub <= 120000 ? `공시가격 ${won(pub)} — 12억 원 이하라 집값 기준은 맞아요` : `공시가격 ${won(pub)} — 12억 원을 넘어 지금 집으로는 가입이 어려워요(더 작은 집으로 옮기면 가능)` });
    let head = '주택연금 가입 기준: 부부 중 1명 만 55세 이상 · 부부 합산 공시가격 12억 원 이하';
    if (P.spFut != null) {
      mine.push({ k: '두 분 나이', v: `${age != null ? `본인 만 ${age}세 · ` : ''}배우자는 앞으로 만 ${P.spFut}세 — 나이 조건은 신청하는 날의 만 나이로 따져서, 배우자의 지금 나이로 확인해야 해요` });
      if (age != null && age >= 55) head = '본인 나이로 주택연금 나이 기준은 맞아요 — 남은 건 공시가격과 실제 거주';
      else if (P.spFut >= 55) head = `배우자가 만 ${P.spFut}세가 되는 때부터 주택연금 나이 조건(부부 중 1명 만 55세 이상)에 들어가요`;
    } else if (age != null && P.sp != null) {
      const hi = Math.max(age, P.sp);
      mine.push({ k: '두 분 나이', v: hi >= 55 ? `본인 만 ${age}세 · 배우자 만 ${P.sp}세 — ${P.sp >= 55 && age < 55 ? '배우자가' : age >= 55 && P.sp < 55 ? '본인이' : '두 분 모두'} 만 55세 이상이라 나이 기준은 맞아요` : `본인 만 ${age}세 · 배우자 만 ${P.sp}세 — 두 분 모두 만 55세 전이라 ${55 - hi}년 뒤부터` });
      if (hi >= 55) head = `${P.sp >= 55 ? '배우자' : '본인'} 나이로 주택연금 나이 기준은 맞아요 — 남은 건 공시가격과 실제 거주`;
    } else if (age != null && P.single) {
      mine.push({ k: '내 나이', v: age >= 55 ? `만 ${age}세 · 배우자 없음 — 나이 기준은 맞아요` : `만 ${age}세 · 배우자 없음 — 지금은 불가, ${55 - age}년 뒤부터` });
      if (age < 55) head = `지금은 주택연금에 가입할 수 없어요 — 배우자가 없으면 본인이 만 55세 이상이어야 해요(${55 - age}년 뒤부터)`;
    } else if (age != null) mine.push({ k: '내 나이', v: age >= 55 ? `만 ${age}세 — 나이 기준(부부 중 1명 만 55세 이상)은 맞아요` : `만 ${age}세 — 배우자가 만 55세 이상이면 지금도, 아니면 부부 중 1명이 만 55세가 되면 가입할 수 있어요` });
    if (P.where) { mine.push({ k: '공시가격 조회', v: '국토교통부 부동산 공시가격 알리미에서 주소(단지·동·호)로 — 아파트는 공동주택, 단독·다가구는 개별주택 가격' }); if (age == null) head = '주택연금 대상인지는 공시가격 알리미에서 공시가격부터 확인해요 — 12억 원 이하면 집값 기준은 맞아요'; }
    const ex = (P.where ? '시세(실거래가)와 공시가격은 달라서 시세로 대신 판단하지 않아요. ' : '') + '집이 여러 채면 공시가격을 합쳐 봐요(12억 원 넘는 2주택은 3년 안에 1채를 팔면 가입 가능). 가입한 집에 실제로 살아야 해요' + (P.stay ? '(지금 집에 계속 사시면 이 조건은 맞아요)' : '') + '. 매달 받는 돈은 나이·집값·지급 방식에 따라 달라서 한국주택금융공사 예상 연금 조회로 확인해 주세요.';
    const needAge = age == null && !(P.sp >= 55), needPub = pub == null;
    const askT = needAge && needPub ? (P.where ? '공시가격을 확인하신 뒤 금액과 나이(배우자 나이도)를 알려 주시면 가입 기준에 맞는지 바로 짚어 드려요.' : '나이(배우자 나이도)와 공시가격을 알려 주시면 가입 기준에 맞는지 바로 짚어 드려요.')
      : needPub ? (P.where ? '공시가격을 확인하시면 금액을 알려 주세요. 12억 원 기준에 맞는지 바로 짚어 드려요.' : '집 공시가격은 얼마쯤인가요?') : needAge ? '나이(배우자가 있으면 배우자 나이도)를 알려 주세요.' : '';
    return { head,
      nums: [{ k: '나이', v: '부부 중 1명 만 55세 이상' }, { k: '집값', v: '부부 합산 공시가격 12억 원 이하' }].concat(mine),
      ex,
      warn: [P.stay ? '지금 집에 계속 사는 조건으로 안내했어요. 이 안내는 가입 기준만 알려 드려요.' : '주택연금을 받을지, 집을 줄여 이사할지는 세금·생활비·자녀 증여 계획을 함께 보고 정해 주세요. 이 안내는 가입 기준만 알려 드려요.'],
      src: P.where ? ['hf_pension', 'realty'] : ['hf_pension'], asOf: '2026년 12월 5일 한국주택금융공사 안내 확인',
      ask: askT && !(P.single && age != null && age < 55) ? { key: needAge ? 'age' : 'pub', t: askT, why: needAge ? '이걸 여쭤보는 이유: 부부 중 1명이 만 55세 이상이어야 가입할 수 있고, 매달 받는 돈도 나이가 많을수록 커져요' : '이걸 여쭤보는 이유: 부부 합산 공시가격이 12억 원 이하여야 가입할 수 있고, 매달 받는 돈도 공시가격에 따라 달라져요' } : null };
  }
  /* 상가 임대차 질문인지(주거 말이 함께 있으면 아님 — '상가 근처 원룸 전세'는 주거) · 카드가 주택임대차보호법 근거인지 */
  function COMM_Q(f) { f = String(f || ''); return /(상가|점포|가게|매장|사무실|근생|근린생활|권리금|임차상인|상가건물)/.test(f) && !/(주택|아파트|빌라|다세대|원룸|투룸|주거용|오피스텔)/.test(f); }
  function HOUSE_LAW(c) { try { return /주택임대차보호법|주택\s*임대차/.test(JSON.stringify([c.head, c.nums, c.ex, c.src])); } catch (e) { return false; } }
  /* 토지거래허가구역 안내 — 지역·기간은 날짜별 규제지역 표 assets/reg-zones.js(JDJ_REG) 한 곳에서(2026.12.18 재지정: 서울 25개 구·경기 12곳 아파트 2027.6.30까지).
     예전엔 지역과 상관없이 '토지이음에서 확인'만 말해, 강남구 아파트(전부 허가 대상)도 '주소에 따라 다르다'로 답하던 것 */
  function landPermitCard(f) {
    const R = root.JDJ_REG || (typeof require === 'function' ? (() => { try { return require('./reg-zones.js'); } catch (e) { return null; } })() : null);
    const base = { nums: [{ k: '주거용 집', v: '허가받은 대로 직접 살아야 함(보통 2년) — 세 낀 집은 사기 어려움' }], ex: '허가 없이 계약하면 효력이 없고, 목적대로 쓰지 않으면 이행강제금이 있어요.', src: ['toh11', 'toh17', 'eum'] };
    if (!R || !R.thpRows) return Object.assign({ head: '토지거래허가구역에서는 시장·군수·구청장 허가를 받아야 사요' }, base, { nums: base.nums.concat([{ k: '확인', v: '토지이음에서 주소로 지정 여부 확인' }]) });
    const today = R.today(), K = d => ko(d);
    const aptNow = Object.keys(R.NAMES).map(c => ({ c, r: (R.thpRows(c, today) || {}).apt })).filter(x => x.r && x.r.until);
    const byUntil = {}; aptNow.forEach(x => { (byUntil[x.r.until] = byUntil[x.r.until] || []).push(x.c); });
    const ends = Object.keys(byUntil).sort(), main = ends.length ? ends.reduce((a, b) => byUntil[a].length >= byUntil[b].length ? a : b) : '';
    const others = ends.filter(d => d !== main).map(d => byUntil[d].map(c => R.NAMES[c][1].replace(/^[^ ]+시 /, '')).join('·') + ' ' + K(d) + '까지').join(', ');
    const seoulAll = aptNow.filter(x => x.c.slice(0, 2) === '11').length >= 25, ggMain = (byUntil[main] || []).filter(c => c.slice(0, 2) === '41').length;
    const listNum = main ? { k: '지금 지정된 곳(아파트)', v: `${seoulAll ? '서울 25개 구 전체' : '서울 일부'}${ggMain ? '·경기 ' + ggMain + '곳' : ''} — ${K(main)}까지`, s: (others ? others + ' · ' : '') + '2026년 12월 18일 국토교통부 재지정 발표 기준' } : null;
    /* 질문에 든 시·군·구(서울 중구·강서구는 다른 시에도 있어 '서울'이 같이 있을 때만) */
    const AMB = /^(중구|강서구|동구|서구|남구|북구)$/;
    let hit = null;
    for (const c of Object.keys(R.NAMES)) {
      const nm = R.NAMES[c][1]; if (/그 밖/.test(nm)) continue;
      const last = nm.split(' ').pop(), full = nm.replace(/\s/g, '');
      const stem = last.replace(/[시구군]$/, '');   // '분당'·'강남'·'과천'처럼 구·시 없이 말해도(두 글자 이상, 여러 곳에 있는 이름 빼고)
      const ok = (f.indexOf(full) >= 0 && (full !== last || !AMB.test(last) || /서울/.test(f))) || (f.indexOf(last) >= 0 && (!AMB.test(last) || /서울/.test(f))) || (stem.length >= 2 && !AMB.test(last) && f.indexOf(stem) >= 0);
      if (ok && (!hit || full.length > hit.full.length)) hit = { c, nm: (c.slice(0, 2) === '11' ? '서울 ' : '') + nm, full, last };
    }
    if (!hit) return Object.assign({ head: '토지거래허가구역에서는 시장·군수·구청장 허가를 받아야 사요' }, base, { nums: (listNum ? [listNum] : []).concat(base.nums, [{ k: '확인', v: '토지이음에서 주소로 지정 여부 확인' }]) });
    const rr = R.thpRows(hit.c, today) || {}, ap = rr.apt, sx = ap && R.srcOf ? R.srcOf(Object.assign({}, ap, { s: ap.s2 || ap.s })) : null;
    const gov = hit.c.slice(0, 2) === '11' ? '구청장' : '시장';   // 서울 자치구는 구청장, 경기 시·일반구는 시장
    if (ap) return Object.assign({}, base, { head: `${hit.nm} 아파트는 지금 토지거래허가구역이라 ${gov} 허가를 받아야 사요`,
      nums: [{ k: '지정 기간', v: `${K(ap.f)}부터 ${ap.until ? K(ap.until) + '까지' : '해제 발표 전까지'}`, s: sx && sx.nm ? sx.nm : '' }].concat(base.nums, [{ k: '빌라·단독·땅', v: rr.dong ? `${rr.dong.sub}은 종류와 상관없이 허가 대상` : '아파트만 일괄 지정 — 다른 종류는 토지이음에서 주소로 확인' }]),
      ex: base.ex + (ap.until ? ` 지정 기간이 끝나기 전에 연장·해제 발표가 나올 수 있어, 계약 직전에 다시 확인하세요.` : '') });
    return Object.assign({}, base, { head: `${hit.nm} 아파트는 지금 토지거래허가구역으로 한꺼번에 지정돼 있지 않아요`,
      nums: (listNum ? [listNum] : []).concat([{ k: '확인', v: '개발 예정지 등 일부 땅은 따로 지정될 수 있어 토지이음에서 주소로 확인' }]), ex: '토지거래허가구역이 아니면 허가 없이 계약하고, 실거주 의무도 없어요.' });
  }
  /** 문장 → 안내 카드 {id, sc, head, nums, ex, warn, src, asOf, ask} | null */
  /** 전세 금액 역할(#367 12/21 CG05): 앞말로 매매가·보증금·선순위 빚(근저당·대출)을 가름. 매매·보증금이 다 정해지면 {sale, dep, mort}, 아니면 null.
      loose=1 이면 보증금만 있어도 {dep} — '보증금 5억'처럼 첫 금액을 보증금으로 잘못 부르지 않게 */
  function jsRoles(t, M, loose) {
    t = String(t || ''); M = M || [];
    const pre = x => t.slice(Math.max(0, (x.i || 0) - 12), x.i || 0).replace(/\s+/g, '');
    const mortL = M.filter(x => /(근저당|선순위|대출|빚|채권최고액|융자|담보)\S{0,4}(?:도|은|는|이|가|이랑|과|와)?(?:약)?$/.test(pre(x)));
    const rest = M.filter(x => mortL.indexOf(x) < 0);
    let dep = rest.find(x => /(보증금|전세금|전셋값|전세가|전세)(?:은|는|이|가|을|를)?(?:약)?$/.test(pre(x)));
    let sale = rest.find(x => x !== dep && /(매매가|매매|시세|집값|매가|공시가격|공시가)(?:은|는|이|가)?(?:약)?$/.test(pre(x)));
    if (loose && !sale) return dep ? { dep: dep.v } : null;
    if (!sale || !dep) { const o = rest.slice().sort((a, b) => b.v - a.v); if (!sale) sale = o.find(x => x !== dep); if (!dep) dep = o.find(x => x !== sale); }
    if (!sale || !dep || !(dep.v < sale.v * 1.5) || !(sale.v > 0)) return loose && dep ? { dep: dep.v } : null;
    const mort = mortL.reduce((a, x) => a + x.v, 0);
    return { sale: sale.v, dep: dep.v, mort: mort > 0 && mort < sale.v ? mort : 0 };
  }
  function infoAnswer(text, opt) {
    const t = String(text || ''), f = t.replace(/\s/g, ''), M = moneys(t), tool = !!(opt && opt.tool);
    const comm = COMM_Q(f);
    for (const it of INFO) {
      if (it.tool && !tool) continue;   // 실제 AI 도구(rule_info)에서만 쓰는 안내 — 규칙 경로의 고민 고르기(갈아타기 계산 등)는 그대로
      let ok = false; try { ok = it.when(f, t, M); } catch (e) { ok = false; }
      if (!ok) continue;
      const c = it.make(f, t, M); if (!c) continue;
      if (comm && HOUSE_LAW(c)) continue;   // 상가 질문에 주택임대차보호법 카드를 내지 않음(engine #367 F-comm-05) — 맞는 상가 카드가 없으면 AI 가 일반 지식으로 답함
      /* 틀린 전제 + 계산할 금액이 함께 있으면 바로잡은 뒤 계산도 이어서(cont) */
      return Object.assign({ id: it.id, sc: it.sc || '', asOf: c.asOf || `${ko(todayKst())} 기준 안내`, cont: /^fix_/.test(it.id) && M.length > 0 }, c, { head: JOSA(c.head) });
    }
    return null;
  }

  /* ---------- 되묻기 이유 한 줄(대표 12/5 12:09 — 00-PRIORITIES 1-2 되묻기 원칙) ----------
     묻는 칸마다 "이걸 여쭤보는 이유: ~에 따라 ~가 약 OO 달라져요". 아는 값이 있으면 같은 엔진으로 두 경우를 실제로 계산해 금액 차이를 보여 주고,
     계산할 값이 모자라면 무엇이 달라지는지 구체적으로(예: 살 때 조정대상지역이면 비과세에 2년 거주가 필요). 버튼 답은 그대로 두고 이 줄만 덧붙여요. */
  const WHY = '이걸 여쭤보는 이유: ';
  const WHY_TXT = {
    hh: '1세대 1주택이면 12억 원까지 양도세가 없어서, 집이 몇 채인지에 따라 세금이 몇천만~몇억 원 달라져요',
    rs: '실제로 산 기간에 따라 비과세(살 때 조정대상지역이면 2년 거주)와 장기보유특별공제(1년에 4%씩)가 달라져요',
    adj: '살 때 그곳이 조정대상지역이었으면(2017.8.3 이후 취득) 비과세를 받으려면 2년 이상 살아야 해요. 안 살았다면 세금이 크게 나와요',
    acq: '산 날에 따라 보유 2년(비과세)·장기보유특별공제와 그때 조정대상지역이었는지가 정해져요',
    acqp: '판 값에서 산 값을 뺀 차익에 세금이 붙어서, 산 값이 세금을 그대로 정해요',
    salep: '판 값에서 산 값을 뺀 차익에 세금이 붙고, 12억 원이 넘으면 1주택도 넘는 부분만큼 세금이 생겨요',
    pub: '종부세·재산세는 시세가 아니라 공시가격으로 계산해서, 공시가격을 모르면 금액을 낼 수 없어요(짐작해 계산하지 않아요)',
    one: '1세대 1주택이면 공시가격 12억 원까지 종부세가 없고 나이·보유 공제가 있어요. 여러 채면 모두 합쳐 계산해요',
    price: '집값에 따라 취득세율(1~3%)과 대출 한도(가격대별 최대 금액)가 달라져요',
    region: '규제지역(서울 전역 등)이면 대출 비율(LTV)이 낮고 세금 규칙도 달라져요',
    own: '무주택·생애 첫 집이면 대출 비율이 더 높고, 1주택이면 기존 집을 팔아야 하는 조건이 붙어요',
    income: '1년에 갚는 원리금이 소득의 40%를 넘을 수 없어서(DSR) 소득에 따라 대출 한도가 달라져요',
    cash: '가진 돈 + 대출로 살 수 있는 집값의 위쪽 끝이 정해져요',
    debt: '다른 대출의 1년 원리금도 DSR에 들어가서, 많을수록 새 대출 한도가 줄어요',
    lrate: '금리가 1%p 오르면 같은 소득으로 받을 수 있는 대출이 줄고 매달 갚을 돈이 늘어요',
    houses: '산 뒤 집이 몇 채인지에 따라 취득세율이 1~3%에서 8%·12%까지 달라져요',
    over85: '전용 85㎡를 넘으면 농어촌특별세(집값의 0.2%)가 더 붙어요',
    small: '생애최초 빌라는 전용 60㎡ 이하(수도권 6억·그 밖 3억 원 이하)면 감면 한도가 300만 원, 아니면 200만 원이라 최대 100만 원 달라져요',
    birth: '만 30세가 된 날(30세 전에 혼인했으면 혼인신고일)부터 무주택 기간 점수가 1년에 2점씩 붙어서, 생일에 따라 가점이 달라질 수 있어요',
    married: '30세 전에 혼인신고를 했으면 혼인신고일부터 무주택 기간을 세서 가점이 달라져요',
    homeown: '세대에 집이 있으면 무주택 기간 점수(최대 32점)가 0점이고 특별공급도 못 넣어요',
    deps: '부양가족 1명마다 가점이 5점씩(최대 35점) 달라져요',
    accd: '통장 가입 기간 1년마다 가점이 1점씩(최대 17점) 달라져요',
    csido: '해당 지역 우선 공급과 커트라인이 시·도마다 달라요',
    newd: '새 집 잔금일부터 예전 집을 팔아야 하는 기한(2~3년)을 세요',
    oa: '두 집 모두 조정대상지역이면 예전 집 처분 기한이 2년, 아니면 3년이라 기한이 1년 달라져요',
    na: '두 집 모두 조정대상지역이면 예전 집 처분 기한이 2년, 아니면 3년이라 기한이 1년 달라져요',
    pre: '2026년 8월 3일 전에 새 집 계약금을 냈으면 예전 규칙(처분 기한 3년)이 적용돼요',
    rel: '증여 공제가 배우자 6억·성년 자녀 5천만·미성년 자녀 2천만 원처럼 관계마다 달라 세금이 크게 달라져요',
    value: '증여세는 증여하는 날의 시가로 매겨서 이 금액이 세금을 정해요',
    prior: '10년 안에 같은 분께 받은 증여는 합쳐서 세율을 매겨 세금이 늘 수 있어요',
    gdebt: '함께 넘겨받는 빚만큼은 증여세 대신 양도세로 계산해서(부담부증여) 세금이 달라져요',
    donorone: '증여하는 분이 1세대 1주택이면 넘겨받는 빚 부분의 양도세가 없을 수 있어요',
    end: '만기 6개월~2개월 전까지 갱신을 요구해야 해서, 만기일로 할 일과 날짜가 정해져요',
    dep: '보증금 크기에 따라 보증보험 가입·우선변제·중개보수가 달라져요',
    wdep: '보증금과 월세를 바꾸는 비율(전월세 전환율)로 손익을 비교해요',
    wrent: '월세가 1년에 얼마인지에 따라 전세와 월세 중 어느 쪽이 싼지가 바뀌어요',
    jrate: '전세대출 이자와 월세를 같은 기준으로 비교하려고 여쭤봐요',
    senior: '먼저 잡힌 빚이 크면 보증금을 돌려받지 못할 위험(깡통전세)이 커져요',
    htype: '아파트·빌라·오피스텔마다 시세 확인 방법과 보증보험 기준이 달라요',
    kb: '시세 대비 보증금(전세가율)으로 위험도를 판단해요',
    szone: '지역마다 소액임차인 우선변제 금액이 달라요(서울 5,500만 원 등)',
    deal: '매매·전세·월세마다 중개보수 요율이 달라요',
    amt: '거래 금액 구간에 따라 중개보수 요율과 한도가 달라져요',
    stage: '단계마다 남은 기간과 조합원 지위 양도 제한이 달라요',
    danji: '단지를 알면 실거래 시세·공시가격을 자료에서 바로 채워 더 정확히 계산해요',
    mlist: '집마다 산 때·가격이 달라 어느 집을 먼저 파느냐에 따라 세금이 크게 달라져요',
    rtype: '임대 유형마다 의무기간과 세금 혜택이 달라요',
    regd: '등록일에 따라 의무기간이 끝나는 날이 정해져요',
    rkind: '아파트는 2020년 8월 18일부터 새로 등록할 수 없어 혜택이 달라요',
    rstate: '자동 말소인지 스스로 말소인지에 따라 세금 혜택 유지 여부가 달라요',
    work: '출퇴근 시간 기준으로 살 만한 지역 후보가 달라져요',
    btype: '사는지 전세로 가는지에 따라 필요한 돈과 대출 규칙이 달라요',
    newprice: '새 집 값에 따라 취득세·대출 한도와 모자라는 돈이 정해져요',
    newreg: '새 집 지역이 규제지역인지에 따라 대출 비율과 처분 조건이 달라져요',
    kids: '자녀 수에 따라 정책 대출 금리·한도가 달라져요',
    newly: '신혼부부(혼인 7년 안)는 정책 대출 소득 기준과 한도가 더 넉넉해요',
    baby: '2년 안에 아이를 낳았으면 신생아 특례 대출(낮은 금리)을 받을 수 있어요',
    dual: '맞벌이면 정책 대출 소득 기준이 더 높아요',
    size: '이사 규모에 따라 이사 비용 범위가 달라져요',
    mdate: '이사 날짜에 따라 계약·대출·전입 신고 일정이 정해져요',
    /* 넓은 질문 좁히기(find_home)·예산 맞춤(guide-budget)·재개발·재건축(guide-redev) */
    budget: '예산에 따라 볼 수 있는 단지 수가 크게 달라져서, 맞는 후보만 추려 드리려고 여쭤봐요',
    gu: '지역마다 같은 예산으로 살 수 있는 평형·단지가 크게 달라져요',
    age: '신축만 보면 같은 예산에서 후보가 확 줄고 가격대가 달라져요',
    station: '역에서 걸어서 10분 안쪽만 보면 후보와 가격대가 달라져요',
    rcash: '가진 돈 + 대출로 살 수 있는 집값의 위쪽 끝이 정해져서, 후보 단지가 달라져요',
    rinc: '소득에 따라 대출 한도(DSR 40%)가 달라져 살 수 있는 집값이 바뀌어요',
    rsize: '평형(가족 수)에 따라 같은 예산으로 고를 수 있는 단지가 달라져요',
    rwork: '출퇴근하는 곳에 따라 살 만한 지역 후보가 달라져요',
    rnew: '신축만 보면 같은 예산에서 후보가 확 줄고 가격대가 달라져요',
    rfirst: '생애 처음 사는 집이면 담보 비율(LTV)이 더 높아 대출 한도가 늘어요',
    rbud: '빌라 가격대에 따라 들어갈 수 있는 구역과 남는 돈이 달라져요',
    rgu: '지역마다 구역 단계와 가격대가 달라 후보가 달라져요',
    rlive: '직접 들어가 살 수 있어야 하는지에 따라 대출·실거주 요건과 고를 구역이 달라져요',
    rwait: '착공까지 기다릴 수 있는 기간에 따라 고를 수 있는 구역 단계가 달라져요',
    rloan: '대출이 필요하면 규제지역·토지거래허가 여부에 따라 살 수 있는 곳이 달라져요'
  };
  const yrM = (a, E) => { const d = rsDate(a); return a.rs === 'past' && a.rsm != null ? +a.rsm : d ? Math.max(0, Math.floor(diffD(d < a.acq ? a.acq : d, E.today) / 30.4375)) : a.rs === 'none' ? 0 : null; };
  /** 같은 엔진으로 양도세 한 번(o: hh·adj·rsM 바꿔 보기) → 원 또는 null(값 모자람) */
  function cgtTry(a, E, o) {
    o = o || {};
    if (!E || !E.T || !E.T.calcCGT || !a || !a.acq || !(+a.acqp > 0) || !(+a.salep > 0)) return null;
    const hh = o.hh != null ? o.hh : (['1', '2', '3'].indexOf(String(a.hh)) >= 0 ? +a.hh : 1);
    const adj = o.adj != null ? o.adj : a.adj === 'y' ? true : a.adj === 'n' ? false : adjAt(E, a.region, a.acq) === true;
    let rsM = o.rsM != null ? o.rsM : yrM(a, E); if (rsM == null) rsM = Math.max(0, Math.floor(diffD(a.acq, E.today) / 30.4375));
    try {
      return E.T.calcCGT({ acqDate: a.acq, acqPrice: a.acqp * 1e4, price: a.salep * 1e4, salePrice: a.salep * 1e4, saleDate: E.today, expenses: 0, residMonths: rsM, living: rsM > 0, houses: hh, acqAdj: adj, adjAt: d => (d === a.acq && o.adj != null) ? adj : adjAt(E, a.region, d) === true, saleAdj: adjAt(E, a.region, E.today) === true }).total;
    } catch (e) { return null; }
  }
  const gap = (x, y) => wonW(Math.abs(x - y));
  /** 되묻기 이유 한 줄: whyAsk('hh', 지금 아는 값 a, 엔진 E, 고민 id) → '이걸 여쭤보는 이유: …' */
  function whyAsk(key, a, E, scId) {
    a = a || {}; E = E || null;
    try {
      const full = a.acq && E && E.today ? Math.max(0, Math.floor(diffD(a.acq, E.today) / 30.4375)) : null;
      if (key === 'hh') { const x = cgtTry(a, E, { hh: 1 }), y = cgtTry(a, E, { hh: 2 }); if (x != null && y != null && x !== y) return `${WHY}지금 조건으로 계산하면 이 집 하나뿐일 때 양도세 ${wonW(x)}, 2채일 때 ${wonW(y)} — 약 ${gap(x, y)} 달라져요`; }
      if (key === 'rs') { const x = cgtTry(a, E, { rsM: full }), y = cgtTry(a, E, { rsM: 0 }); if (x != null && y != null && x !== y) return `${WHY}산 날부터 쭉 사셨으면 양도세 ${wonW(x)}, 안 사셨으면 ${wonW(y)} — 약 ${gap(x, y)} 달라져요`; }
      if (key === 'adj' || key === 'acq_adj') {
        const inf = E && E.ADJ && E.ADJ.info && a.region && a.acq ? E.ADJ.info(null, a.region.name, a.acq, { code: a.region.code, dong: a.dong }) : null;
        const pre = inf && inf.v === 'ask' && inf.why ? inf.why + '. ' : '';
        const x = cgtTry(a, E, { adj: true }), y = cgtTry(a, E, { adj: false });
        if (x != null && y != null && x !== y) return `${WHY}${pre}살 때 조정대상지역이었으면 비과세에 2년 거주가 필요해 양도세 ${wonW(x)}, 아니었으면 ${wonW(y)} — 약 ${gap(x, y)} 달라져요`;
        return `${WHY}${pre}${WHY_TXT.adj}`;
      }
      if (key === 'small' && +a.price > 0 && E && E.T && E.T.acqTax) {
        const adj = adjAt(E, a.region, E.today) === true, p = { price: +a.price * 1e4, houses: 1, adj, first: true };
        const x = E.T.acqTax(Object.assign({}, p, { firstSmall: true })).total, y = E.T.acqTax(p).total;
        if (x !== y) return `${WHY}전용 60㎡ 이하면 취득세 ${wonW(x)}, 넘으면 ${wonW(y)} — 생애최초 감면 한도(300만·200만 원) 차이로 약 ${gap(x, y)} 달라져요`;
      }
      if (key === 'houses' && +a.price > 0 && E && E.T && E.T.acqTax) {
        const adj = adjAt(E, a.region, E.today) === true, f = h => E.T.acqTax({ price: +a.price * 1e4, houses: h, adj, over85: a.over85 === 'y' }).total;
        const x = f(1), y = f(2); if (x !== y) return `${WHY}산 뒤 1채면 취득세 ${wonW(x)}, 2채(예전 집도 계속 가짐)면 ${wonW(y)} — 약 ${gap(x, y)} 달라져요`;
      }
      if (key === 'over85' && +a.price > 0) return `${WHY}전용 85㎡를 넘으면 농어촌특별세(집값의 0.2%)가 약 ${won(Math.round(+a.price * 0.002))} 더 붙어요`;
      if (key === 'region' && scId === 'acq_tax' && +a.price > 0 && E && E.T && E.T.acqTax && ['2', '3'].indexOf(String(a.houses)) >= 0) {
        const f = adj0 => E.T.acqTax({ price: +a.price * 1e4, houses: +a.houses, adj: adj0, over85: a.over85 === 'y' }).total, x = f(true), y = f(false);
        if (x !== y) return `${WHY}산 뒤 ${a.houses}주택이면 조정대상지역에서는 취득세 ${wonW(x)}, 아니면 ${wonW(y)} — 약 ${gap(x, y)} 달라져요`;
      }
      if ((key === 'region' || key === 'own') && +a.price > 0 && E && E.L && E.L.limit) {
        const lim = o => { try { const r = E.L.limit(Object.assign({ price: +a.price, income: 0, debt: 0, rate: 4 }, o)); return Math.floor(Math.min(r.a, r.b)); } catch (e) { return null; } };
        if (key === 'region') { const x = lim({ g: 'reg', own: a.own || 'none' }), y = lim({ g: 'capfree', own: a.own || 'none' }); if (x != null && y != null && x !== y) return `${WHY}${won(+a.price)} 집이면 규제지역은 최대 대출 ${won(x)}, 수도권 비규제지역은 ${won(y)} — 약 ${won(Math.abs(x - y))} 달라져요`; }
        else { const g = a.region && a.region.code ? undefined : E.L.ANY_GROUP, x = lim({ g, code: a.region && a.region.code, own: 'first' }), y = lim({ g, code: a.region && a.region.code, own: 'none' }); if (x != null && y != null && x !== y) return `${WHY}${won(+a.price)} 집이면 생애 첫 집은 최대 대출 ${won(x)}, 그냥 무주택은 ${won(y)} — 약 ${won(Math.abs(x - y))} 달라져요`; }
      }
      if (key === 'birth' && a.birthLo && a.birthHi && E && E.CY && E.CY.CY) {
        const tot = b => { try { return E.CY.CY.total({ own: a.homeown === 'y', birth: b, married: a.married === 'y', marDate: a.marDate || '', deps: +a.deps || 0, accDate: a.accd, noAcc: false }, E.today).sum; } catch (e) { return null; } };
        const lo = tot(a.birthHi), hi = tot(a.birthLo); if (lo != null && hi != null && lo !== hi) return `${WHY}생일이 언제냐에 따라 가점이 ${Math.min(lo, hi)}점~${Math.max(lo, hi)}점으로 달라져요(만 30세가 된 날부터 무주택 기간을 세요)`;
      }
    } catch (e) { /* 계산이 안 되면 아래 설명 */ }
    if (key === 'dep' && scId === 'wolse_conv') return WHY + '전세 보증금과 월세 보증금의 차이로 매달 이자와 월세를 같은 기준에서 비교해요';
    /* 학군 이사는 지역을 대출 규칙이 아니라 학교 배정·시세로 써요 — 대출 비율 이유가 붙던 것(engine #286 남은 '학군 좋은 동네' 이유 문장) */
    if (key === 'region' && scId === 'school_move') return WHY + '학교 배정(학구)과 학원가·집값이 시·군·구마다 달라서, 그 지역 기준으로 시세와 예산을 맞춰 봐요';
    if (WHY_TXT[key]) return WHY + WHY_TXT[key];
    if (scId === 'find_home') return WHY + '답에 맞춰 후보 단지를 좁혀 드려요';
    const q = arguments[4];
    return WHY + (q && q.hint ? String(q.hint).replace(/[.。]\s*$/, '') : '이 값에 따라 계산 결과가 달라져서 정확히 맞추려고 여쭤봐요');
  }
  /** 'N년 살았어요'가 공제·비과세 경계(2·3·10년)일 때: 꽉 채운 경우와 한 달 모자란 경우 세금 차이 */
  function whyBoundary(a, E) {
    if (!(a && a.rs === 'past' && a.rsm != null)) return '';
    const x = cgtTry(a, E, { rsM: +a.rsm }), y = cgtTry(a, E, { rsM: Math.max(0, +a.rsm - 1) }), n = Math.round(a.rsm / 12);
    if (x != null && y != null && x !== y) return `${WHY}${n}년을 꽉 채웠으면 양도세 ${wonW(x)}, 한 달이라도 모자라면 ${wonW(y)} — 약 ${gap(x, y)} 달라져요`;
    return `${WHY}${n}년에서 하루라도 모자라면 장기보유특별공제(1년에 4%)나 비과세가 달라질 수 있어요`;
  }

  /* 재산세·종부세 공시가격 자동 조회(engine #168 — 대표 휴대폰 12/6 '○○ 34평 올해 종부세'에 '공시가격은 얼마인가요?'만 나온 것)
     gsLook: 이 문장으로 공시가격을 (다시) 찾아야 하는지 — 재산세·종부세 상담에서 공시가격이 아직 없고 문장에 단지 이름이 있으면.
       공시가격을 묻는 중(되묻기 대기)이어도, 앞서 찾기를 이미 한 번 했어도(gsDone) 새 단지 이름이면 다시 찾아요.
     gsAsk: 공시가격을 물어야 할 때 문장 — 못 찾은 이유 + 단지 이름·평형을 먼저(직접 입력은 보조) */
  function gsLook(st, t, AC) {
    if (!st || st.id !== 'prop_tax' || !(st.a && (st.a.pub == null || st.a.pub === ''))) return false;
    /* 세금과 관계없는 새 질문('잠실엘스 시세'·'은마 관리비')은 공시가격 찾기로 받지 않아요(대표 12/8 — 묻는 중 새 질문) */
    if (OTHER_Q_RX.test(String(t || '').replace(/\s/g, '')) && !/(공시|종부|재산세|세금|보유세)/.test(String(t || ''))) return false;
    const nt = AC && AC.nameText ? AC.nameText(t) : { name: '' };
    return !!nt.name;
  }
  /* ---------- 묻는 중 새 질문(대표 12/8 — 아침 '전세 만기 재계약' 날짜 질문에 멈춘 채 저녁에 '잠실엘스 시세'를 물으면 날짜 답으로 받아 '잘 못 알아들었어요') ----------
     ① 묻는 상태는 2시간이 지나거나 날짜(한국 시간)가 바뀌면 만료 ② 답이 묻는 형식(날짜·금액·예/아니요·고르기)에 맞지 않고 새 질문이면 흐름을 잠시 두고 새 질문으로 */
  const ASK_TTL = 2 * 3600e3;
  const kDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
  /** 묻는 상태가 만료됐는지: at(마지막으로 물은 때, ms) — 없으면 만료 아님 */
  function askStale(at, now) { at = +at || 0; if (!at) return false; now = +now || Date.now(); return now - at > ASK_TTL || kDay(at) !== kDay(now); }
  /* 그 자체로 새 질문인 말(단지 시세·생활·통계·다른 상담 주제)과 묻는 말투 */
  const OTHER_Q_RX = /(시세|실거래|신고가|급매|호가|매매가|전셋값|관리비|대형마트|백화점|지하철|역까지|학군|공매|경매|거래량|가구|인구|통계|브리핑|소식|뉴스|금리|추천|비교|입주\s*물량|분양\s*일정)/;
  const TOPIC_Q_RX = /(얼마|청약|대출|세금|종부세|양도세|취득세|재산세|증여|상속|분양|재개발|재건축|어때|어떤가|어떨까|알려|궁금|보여|찾아)/;
  const QEND_RX = /([?？]|(나요|까요|가요|세요|인가요?|일까요?|할까요?|될까요?|건가요?|뭐야|뭐예요|어디예요|어디야))$/;
  /** 이 말이 그 자체로 새 질문인지(묻는 형식에 맞지 않을 때만 씀) */
  function ownQ(text) {
    const f = String(text || '').replace(/\s/g, '');
    if (f.length < 2) return false;
    return OTHER_Q_RX.test(f) || TOPIC_Q_RX.test(f) || (f.replace(/[?？!.~]/g, '').length >= 3 && QEND_RX.test(f));
  }
  /* 잠시 둔 흐름을 부를 짧은 이름('아까 전세 만기 얘기는 잠시 두고 —') — 고민 제목은 질문 문장이라 그대로 쓰면 어색해요 */
  const SHORT = { sell_when: '아파트 팔 시기', multi_order: '여러 채 정리 순서', cy_where: '청약', rental_biz: '임대사업자 세금', gift_when: '증여 시기', buy_when: '내 집 마련 시기',
    redev_budget: '재개발 투자', rebuild_live: '재건축 실거주', budget_apts: '예산으로 살 아파트', find_home: '아파트 찾기', budget: '내 예산', loan_limit: '대출 한도', special_loan: '특례대출',
    first_home: '생애 첫 집 혜택', buy_cost: '집 살 때 드는 돈', acq_tax: '취득세', exempt: '1주택 비과세', temp2: '일시적 2주택', prop_tax: '재산세·종부세', transfer_tax: '양도세',
    jeonse_renew: '전세 만기', rent_raise: '보증금 인상', deposit_safe: '보증금 걱정', contract_check: '전월세 계약 확인', wolse_conv: '전세·월세 비교', rent_to_buy: '전세에서 집 사기',
    move_time: '이사 준비', broker_fee: '중개보수', high_bargain: '신고가·급매', school_move: '학군 이사', commute: '출퇴근 집 찾기', redev_stage: '재개발·재건축 단계', switch_order: '갈아타기', ad_check: '분양 문자' };
  function shortT(id, D) { if (SHORT[id]) return SHORT[id]; const sc = D && D.sc ? D.sc.find(x => x.id === id) : null; return sc ? String(sc.t).split(/[,?？]/)[0].trim() : '상담'; }
  /** 묻는 중인 질문에 이 말이 답으로 맞는지 미리 보기(상태는 바꾸지 않음) → { r, fit, key }
      fit: 묻는 칸이 채워졌거나 '모르겠어요'로 넘김 · 고르는 질문(nf)은 알아들었으면 맞음 */
  function chatTry(st, text, D, ctx) {
    const c = JSON.parse(JSON.stringify(st || {})), key = c.asked && c.asked.key;
    if (!c.skip) c.skip = []; if (!c.a) c.a = {}; if (!c.from) c.from = {};
    const sk0 = c.skip.length, before = key ? c.a[key] : undefined;
    let r; try { r = chatAnswer(c, text, D, ctx); } catch (e) { r = { ok: false }; }
    const s0 = st.a || {}, chg = k => c.a[k] != null && c.a[k] !== s0[k];
    /* 예산 고민 정정('현금 3억 중 5천은 남겨 둘 거야'·'기존 신용대출 5천 있어'·'8억짜리 집이면?') = 지금 상담에 맞는 답(engine #174 B8·B9) */
    let fit = !!(r && r.ok && (r.recap || (key === 'region' && r.cityChoice) || chg('tprice') || chg('keep') || chg('dbal') || (chg('jloan') && !/한도/.test(String(text || ''))) || Object.keys(c.a).some(k => k.indexOf('side_') === 0 && chg(k)) || (['income', 'debt'].some(chg) && !/(얼마|까지|될까|할까|어때|어떨|알려|궁금|가능|\?|계산|비교|추천)/.test(String(text || '').replace(/\s/g, ''))) || (chg('cash') && /(현금|가진|모은|예산|자금)/.test(String(text || '')))));   // '8억짜리 집이면?' = 예산 고민에 살 집 값을 더한 답
    if (!fit && r && r.ok && key) {
      if (c.asked.nf) fit = true;
      else {
        const v = c.a[key];
        fit = (v != null && v !== '' && JSON.stringify(v) !== JSON.stringify(before)) || c.skip.length > sk0 || (key === 'end' && !!c.a.endMonth && c.a.endMonth !== (st.a || {}).endMonth);
        /* 지역을 묻는 중 '잠실엘스 시세'·'송파구 1인 가구 비율'처럼 지역이 든 새 질문은 지역 답이 아님 */
        const ty = D.q && D.q[key] && D.q[key].type;
        if (fit && (ty === 'region' || ty === 'sido') && OTHER_Q_RX.test(String(text || '').replace(/\s/g, ''))) fit = false;
      }
    }
    /* '권리산정 기준일을 아직 몰라'는 묻던 칸(빌라 가격대)을 건너뛰는 말이 아니라 새 걱정 — '몰라' 낱말만으로 넘기지 않아요(engine #174 C) */
    if (fit && SKIP_RX.test(String(text || '').replace(/\s/g, '')) && /(권리\s*산정|기준일|입주권|분담금|조합원|혼인\s*신고)/.test(String(text || ''))) fit = false;
    return { r: r || { ok: false }, fit, key };
  }
  const GS_WHY = { load: '공시가격 자료를 지금 불러오지 못했어요(인터넷 연결이나 자료 서버 문제일 수 있어요). ', nodanji: '이 단지는 국토교통부 공동주택 공시가격 자료에서 짝을 찾지 못했어요(새로 지었거나 지번·이름이 달라 맞추지 못했을 수 있어요). ',
    noband: '이 단지 공시가격 자료에 말씀하신 평형이 없어요. ', notfound: '말씀하신 단지를 실거래 자료에서 찾지 못했어요(동 이름과 함께 적어 주시면 다시 찾아요). ', timeout: '단지 자료를 받는 데 시간이 오래 걸려 아직 찾지 못했어요. 잠시 뒤 다시 적어 주세요. ' };
  function gsAsk(why) {
    return (GS_WHY[why] || '') + (why ? '부동산 공시가격 알리미에서 우리 집 공시가격을 확인해 적어 주셔도 돼요. 예: 공시가격 16억' : '종부세·재산세는 시세가 아니라 공시가격으로 계산해요. 단지 이름과 평형을 알려 주시면 국토교통부 공시가격을 찾아 바로 계산해요. 예: 은마 34평 · 공시가격을 아시면 ‘공시가격 16억’처럼 적어 주셔도 돼요');
  }
  const API = { spokenFix, typoHint, gwangjuOf, placeOf, placeMap, PLACE_ALIAS, rateRiseQ: f => RATE_RISE_Q(String(f || '').replace(/\s/g, '')), houseAsk, houseIn, houseLine, heard, gsLook, gsAsk, askStale, ownQ, chatTry, shortT, ASK_TTL, GS_WHY, whyAsk, whyBoundary, WHY, WHY_TXT, cgtTry, infoAnswer, rentIntent, missHelp, aiMask, aiNoNum, aiReq, aiSlot, aiPlan, AI_NUM_RX, AI_BAD_RX, linkFill, taxRegion, chatStart, setCityChoice, chatNext, chatAnswer, chatHint, narrowInit, narrowNext, narrowSet, findHomes, findOpt, findChips, findMapUrl, guPreview, BUCKETS, quick, regionExample, norm, extract, apply, findFeatures, moneys, classify, pending, solve, mask, won, wonW, pct, ko, addM, addY, addD, diffD, fill, nextFor, brokerFee, wolseAmt, SMALL, BAD, MIN, SOLVERS: Object.keys(S) };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_GUIDE_CORE = API;
})(typeof window !== 'undefined' ? window : globalThis);
