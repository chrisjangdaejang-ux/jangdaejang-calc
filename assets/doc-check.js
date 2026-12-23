/* 계약 전 서류 점검(대표 2026-12-12 09:45 승인 — 아이디어 ① 확장, engine #279 첨부 읽기 위에)
   서류마다 ① 떼는 법(공식 사이트·누가 신청·집주인 동의) ② 올린 사진·PDF에서 찾은 '확인 결과·주의할 점' ③ 모아서 선순위(보증금+채권최고액)+내 보증금 ÷ 시세(깡통 위험 비율)
   1차(최우선): 신탁원부 · 전입세대확인서 · 확정일자 부여현황 · 국세·지방세 납세증명서(미납국세 열람) · 중개대상물 확인·설명서
   2차(떼는 법·항목 설명만 먼저): 부동산 거래계약 신고필증 · 주택 임대차계약 신고필증 · 자금조달계획서(주택취득자금 조달 및 입주계획서)
   원칙
   - 읽기는 이 기기 안에서만(assets/doc-read.js — 주민번호·전화·계좌는 읽자마자 가림). 이 파일에는 전송·저장 코드가 없어요. 결과는 한 번 보여 주고 창을 닫으면 지워져요.
   - 법률 판단·보증이 아니라 '확인 결과·주의할 점'만, 끝에 전문가(공인중개사·법무사·변호사) 확인 권유. '계약하세요/하지 마세요' 없음.
   - 판단 선은 전세 안전 점검(assets/jsafe-core.js)과 같은 기준: (선순위 + 내 보증금) ÷ 시세 80% 미만 괜찮아요 · 80~90% 주의 · 90% 이상 위험.
   근거(2026-12-12 확인 — 코드 주석에만, 화면에는 쉬운 말)
   - 주택임대차보호법 제3조의7: 임대인은 계약할 때 확정일자 부여일·차임·보증금 정보(제3조의6 ③)와 국세·지방세 납세증명서를 제시. 계약 전 열람 동의로 갈음 가능
     (korea.legal 제3조의7 조문 · 국가법령정보센터 정본 우선)
   - 국세징수법 제109조: 계약 뒤 임대차 시작일 전까지 보증금 1천만 원 초과면 임대인 동의 없이 미납국세 열람(전국 세무서, 2023.4.3부터), 열람은 눈으로만(사본·촬영 불가),
     지방세는 지방세징수법 제6조(시·군·구) (로톡 2026 '미납국세 열람, 임대인 동의 없이도 가능해지는 구간')
   - 신탁원부: 인터넷등기소·등기소, 집주인 협조 없이 확인 가능, 인터넷 발급이 안 되는 경우 등기소 방문 (safehomes '전세계약 전에 떼야 할 서류 7가지' 2026-09 · thecheck 2025)
   - 전입세대확인서: 주민센터, 계약 전에는 임대인(소유자) 협조 필요 (safehomes 위 글)
   - 중개대상물 확인·설명서: 공인중개사법 제25조(중개업자가 작성·교부)
   window.JDJ_DOCCHK / node require — 시험 tools/doc-check-test.js */
(function (root) {
  'use strict';
  const IROS = 'https://www.iros.go.kr/', GOV24 = 'https://www.gov.kr/', HOMETAX = 'https://www.hometax.go.kr/', WETAX = 'https://www.wetax.go.kr/', RTMS = 'https://rtms.molit.go.kr/';
  /* ---------- 서류 종류 ---------- */
  const KINDS = {
    trust: { n: '신탁원부', tier: 1, re: /신탁원부/, why: '등기부 갑구에 "신탁"이 있으면 집의 법적 주인은 수탁자(보통 신탁회사, 개인일 수도 있어요)예요. 원래 집주인이 혼자 임대할 권한이 있는지, 누구 동의가 필요한지가 이 서류에 적혀 있어요.',
      get: [{ t: '대법원 인터넷등기소에서 신탁원부를 열람·발급해요(등기부 갑구의 "신탁" 줄에 적힌 신탁원부 번호로).', u: IROS }, { t: '인터넷 발급이 안 되는 경우가 있어요. 그때는 가까운 등기소에 가서 발급받아요.' }, { t: '집주인 동의 없이 누구나 확인할 수 있어요.' }] },
    move: { n: '전입세대확인서', tier: 1, re: /전입세대\s*(확인서|열람)/, why: '그 집 주소에 이미 전입해 사는 세대(먼저 들어온 세입자)가 있는지 보여 줘요. 나보다 먼저 들어온 세입자의 보증금은 경매 때 나보다 먼저 돌려받을 수 있어요.',
      get: [{ t: '주민센터(행정복지센터)에서 신청해요. 집주인(소유자)은 정부24에서도 볼 수 있어요.', u: GOV24 }, { t: '계약 전에는 집주인 동의(위임장·신분증 사본 등)가 필요해요. 계약한 뒤에는 임대차계약서를 가지고 세입자가 신청할 수 있어요.' }] },
    fixd: { n: '확정일자 부여현황', tier: 1, re: /(확정일자\s*부여\s*현황|임대차\s*정보\s*제공|확정일자\s*부여\s*일)/, why: '다가구·다세대처럼 한 건물에 세입자가 여럿이면, 나보다 먼저 확정일자를 받은 보증금이 얼마인지(선순위 보증금) 보여 줘요.',
      get: [{ t: '주민센터나 등기소에서 신청해요.', u: GOV24 }, { t: '계약 전에는 집주인 동의가 필요해요. 집주인은 계약할 때 이 정보를 보여 주거나 열람에 동의해야 해요(주택임대차보호법).' }, { t: '계약한 뒤에는 세입자가 동의 없이 신청할 수 있어요.' }] },
    tax: { n: '국세·지방세 납세증명서(미납 세금 열람)', tier: 1, re: /(납세\s*증명서|미납\s*국세|체납\s*액)/, why: '집주인이 밀린 세금이 있으면 그 집이 경매될 때 세금이 먼저 빠져 보증금을 다 못 돌려받을 수 있어요.',
      get: [{ t: '집주인이 국세 납세증명서(홈택스·정부24), 지방세 납세증명서(위택스·정부24)를 떼어 계약할 때 보여 줘야 해요(주택임대차보호법). 열람에 동의하는 것으로 대신할 수도 있어요.', u: HOMETAX }, { t: '지방세는 위택스에서 떼요.', u: WETAX },
        { t: '계약한 뒤 입주 전까지는 보증금이 1천만 원을 넘으면 집주인 동의 없이 가까운 세무서에서 미납 국세를 열람할 수 있어요(지방세는 시·군·구청). 열람은 눈으로만 보고 사본·촬영은 안 돼요.' }] },
    broker: { n: '중개대상물 확인·설명서', tier: 1, re: /중개\s*대상물\s*확인\s*[·ㆍ.\s]?\s*설명서/, why: '공인중개사가 집의 권리관계·세금·관리비 같은 중요한 내용을 확인해 적고 설명하는 서류예요. 빈칸이나 빠진 항목은 계약 전에 꼭 물어봐야 해요.',
      get: [{ t: '중개사무소가 작성해 서명하고 계약할 때 건네줘요(공인중개사법). 계약서에 서명하기 전에 초안을 먼저 보여 달라고 하세요.' }, { t: '직거래(중개사 없이)라면 이 서류가 없어요. 그만큼 위 서류들을 직접 떼어 봐야 해요.' }] },
    deal: { n: '부동산 거래계약 신고필증', tier: 2, re: /거래\s*계약\s*신고\s*필증/, why: '매매 계약을 나라에 신고했다는 확인서예요. 신고한 금액·계약일이 계약서와 같은지 봐요.',
      get: [{ t: '계약일부터 30일 안에 중개사(또는 직거래면 매도인·매수인)가 부동산거래관리시스템에서 신고하면 받아요.', u: RTMS }] },
    lease: { n: '주택 임대차계약 신고필증', tier: 2, re: /임대차\s*(계약\s*)?신고\s*필증/, why: '전월세 계약을 신고했다는 확인서예요. 신고하면 확정일자가 함께 붙어요.',
      get: [{ t: '보증금 6천만 원 초과 또는 월세 30만 원 초과 계약은 계약일부터 30일 안에 주민센터나 부동산거래관리시스템에서 신고해요.', u: RTMS }] },
    fund: { n: '자금조달계획서(주택취득자금 조달 및 입주계획서)', tier: 2, re: /(자금\s*조달\s*계획서|취득\s*자금\s*조달\s*및\s*입주\s*계획서)/, why: '집을 살 때 돈을 어디서 마련하는지(예금·대출·증여 등)와 입주 계획을 적어 내는 서류예요. 대상 지역·금액 기준은 정부 대책에 따라 바뀌어요.',
      get: [{ t: '매매 신고 때 부동산거래관리시스템에서 함께 내요(중개사가 대신 제출하기도 해요). 내야 하는 대상·증빙은 그때의 국토교통부 기준을 확인해 주세요.', u: RTMS }] }
  };
  const ORDER = ['trust', 'move', 'fixd', 'tax', 'broker', 'deal', 'lease', 'fund'];
  /** 글자 → 서류 종류 열쇠('' = 모름). 제목에 가까운 말이 먼저 */
  function detect(text) {
    const s = String(text || '').replace(/\s+/g, ' ');
    /* 서류 제목(앞부분)을 본문 항목보다 먼저(Codex P1 PR #134): 확인·설명서 안의 '확정일자 부여현황 정보'·'국세·지방세 체납' 항목 때문에 확정일자·납세 서류로 읽던 것.
       확인·설명서 제목이 어디든 있으면 확인·설명서(다른 서류가 확인·설명서 제목을 담는 일은 없음) → 앞 80자 제목 → 그다음 기존 순서 */
    if (KINDS.broker.re.test(s)) return 'broker';
    const head = s.slice(0, 80);
    for (const k of ORDER) if (KINDS[k].re.test(head)) return k;
    for (const k of ORDER) if (KINDS[k].re.test(s)) return k;
    return '';
  }
  /* ---------- 금액·날짜 ---------- */
  const manOf = (num, unit) => { const v = Number(String(num).replace(/[^0-9]/g, '')); if (!isFinite(v) || !v) return 0; return /만/.test(unit || '') ? v : Math.round(v / 10000); };
  const man = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), r = v % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const dates = s => (String(s).match(/(19|20)\d{2}\s*[.\-년]\s*\d{1,2}\s*[.\-월]\s*\d{1,2}/g) || []).map(d => d.replace(/[^\d]+/g, '-').replace(/-$/, '').split('-').map((x, i) => i ? x.padStart(2, '0') : x).join('-'));

  /* ---------- 서류별 확인 결과(f = [{ lv: r 위험·y 주의·g 괜찮아요·n 확인 필요, t, s }]) ---------- */
  function readTrust(s) {
    const f = [], t = s.replace(/\s+/g, '');
    /* 수탁자: 신탁회사로 단정하지 않음(개인·일반 법인일 수도 — ChatGPT engine #279 12/24 P1) */
    const tm = /수탁자\s*[:：]?\s+((?:주식회사\s*|\(주\)\s*)?[가-힣A-Za-z0-9()]{2,20}(?:\s*주식회사)?)/.exec(String(s)), bad = tm && /^(및|와|과|에게|동의|승낙|승인|우선수익자|위탁자)/.test(tm[1]);
    const who = tm && !bad ? tm[1].replace(/\s+/g, '') : '', corp = /(주식회사|\(주\)|신탁|은행|자산|금융)/.test(who);
    f.push({ lv: 'y', t: '신탁된 집이에요', s: `법적 주인은 수탁자${who ? (corp ? '(신탁회사)' : '(개인 또는 일반 법인일 수 있어요 — 신탁회사로 단정하지 않아요)') : '(보통 신탁회사지만 개인일 수도 있어요)'}예요. 임대할 권한과 보증금을 돌려줄 책임이 누구에게 있는지 이 서류로 확인해야 해요.` });
    /* 임대 조항: 동의가 '필요하다'와 '필요 없다'를 구분(부정어) — 둘 다 보이거나 애매하면 '확인 필요'. 사진 판독 글자는 부정어를 놓칠 수 있어 '필요 없다'도 초록으로 두지 않음 */
    const cls = t.split(/[.。]|(?=제\d+조)/).filter(x => /(임대|전세|임차)/.test(x) && /(수탁자|우선수익자)/.test(x) && /(동의|승낙|승인)/.test(x));
    const C = '(?:동의|승낙|승인)', need = new RegExp(`${C}[^.]{0,8}(?:없이|아니하고|않고)[^.]{0,40}(?:할수없|하지못|못한다|금지|불가)|${C}(?:을|를)?(?:받아야|얻어야|받은후|얻은후|요한다|요함|필요하다|필요함|필요합니다|받아|얻어)|${C}(?:이|가)?필요(?:하|함|합)`);
    const noNeed = new RegExp(`${C}[^.]{0,8}(?:없이|아니하고|않고)[^.]{0,40}(?:할수있|가능)|${C}(?:은|는|이|가|을|를)?(?:필요(?:없|하지않|치않)|요하지(?:아니|않))|${C}불요`);
    const yes = cls.some(x => need.test(x) && !noNeed.test(x)), no = cls.some(x => noNeed.test(x));
    if (yes && !no) f.push({ lv: 'r', t: '임대하려면 수탁자·우선수익자 동의가 필요하다는 조항이 보여요', s: '동의서(수탁자·우선수익자 서명) 없이 원래 집주인과만 계약하면 보증금을 보호받기 어려울 수 있어요. 동의서 원본을 꼭 받으세요.' });
    else if (no && !yes) f.push({ lv: 'y', t: '동의가 필요 없다는 조항으로 읽혀요 — 원문 확인 필요', s: '부정어(없이·아니한다)를 사진에서 잘못 읽으면 뜻이 정반대가 돼요. 해당 조항 원문과, 그 조항이 누구(위탁자·수탁자)의 임대를 말하는지 직접 확인해 주세요.' });
    else if (cls.length) f.push({ lv: 'n', t: '동의 조항이 있지만 필요한지 아닌지 확정하지 못했어요', s: '조항 뜻이 엇갈리거나 흐려요. 원문을 직접 읽고 전문가에게 확인해 주세요.' });
    else if (/(임대|임차)/.test(t)) f.push({ lv: 'y', t: '임대에 관한 조항이 있어요', s: '누가 임대할 수 있는지, 보증금은 누가 돌려주는지 해당 조항을 직접 읽고 전문가에게 확인해 주세요.' });
    else f.push({ lv: 'n', t: '임대에 관한 조항을 찾지 못했어요', s: '사진이 흐리거나 쪽이 빠졌을 수 있어요. 모든 쪽을 올리거나 원본을 확인해 주세요.' });
    if (/우선수익자/.test(t)) f.push({ lv: 'y', t: '우선수익자(보통 대출해 준 금융회사)가 있어요', s: '경매·처분 때 우선수익자가 먼저 돈을 받을 수 있어요. 우선수익 금액을 확인해 주세요.' });
    return { f, who: who ? (corp ? 'corp' : 'person') : '' };
  }
  function readMove(s) {
    const t = s.replace(/[ \t]+/g, ' '), f = [];
    if (/(해당\s*(주소|건물)에?\s*(주민등록|전입)[^\n]{0,20}(없|0\s*세대))|(세대\s*없음)/.test(t)) { f.push({ lv: 'g', t: '전입한 세대가 없다고 나와요', s: '지금 그 주소에 먼저 들어와 사는 세대가 없어요. 잔금 날 한 번 더 확인하면 더 안전해요.' }); return { f, households: 0 }; }
    const n = (t.match(/세대주/g) || []).length - (/세대주\s*성명/.test(t) ? 1 : 0);
    const ds = dates(t).sort(), first = ds[0] || '';
    if (n > 0) f.push({ lv: 'y', t: `전입한 세대가 ${n}곳 보여요`, s: `${first ? `가장 이른 전입일 ${first}. ` : ''}집주인 본인 세대가 아니라면 나보다 먼저 들어온 세입자예요. 그 보증금은 확정일자 부여현황으로 확인하고, 경매 때 나보다 먼저 받을 수 있다는 점을 계산에 넣어 주세요.` });
    else f.push({ lv: 'n', t: '세대 목록을 읽지 못했어요', s: '흐린 부분이 있으면 다시 찍어 주세요.' });
    return { f, households: Math.max(n, 0), first };
  }
  function readFixd(s) {
    const f = [], amts = [];
    const re = /(보증금|임차\s*보증금)\s*[:：]?\s*(금\s*)?([\d,]{4,})\s*(만\s*원|원)?/g; let m;
    while ((m = re.exec(s))) { const v = manOf(m[3], m[4] || (String(m[3]).replace(/[^0-9]/g, '').length <= 6 ? '만원' : '원')); if (v > 0) amts.push(v); }
    /* 표 머리글 '보증금 (원)'·'보증금(만원)' 아래 칸에 금액만 있는 서식(Codex P1 PR #134) — 머리글 뒤 쉼표 금액을 그 단위로 */
    /* ChatGPT 12/23 13:09 (4): '보증금 (원) 차임(원)' 머리글 아래 한 줄의 차임(월세)까지 보증금으로 더해 2건 1억2100만으로 읽던 것 →
       머리글에서 금액 칸 순서(보증금·차임·월세…)를 읽고, 각 줄에서 보증금 칸 자리의 금액만. 칸 수와 줄의 금액 수가 안 맞으면 짐작하지 않고 '읽지 못함' */
    let ambig = false;
    if (!amts.length) { const h = /보증금\s*[(（]\s*(만\s*원|원)\s*[)）]/.exec(s);
      if (h) { const unit = h[1], ls = s.lastIndexOf('\n', h.index) + 1, le = s.indexOf('\n', h.index), head = s.slice(ls, le < 0 ? undefined : le);
        const MONEY = /^(?:\d{1,3}(?:,\d{3})+|\d{5,}|0)$/, isMoneyCol = c => /^(보증금|차임|월세|관리비|임대료)/.test(c);
        const hcols = (le < 0 ? head.slice(h.index - ls) : head).replace(/\s*[(（][^)）]*[)）]/g, '').trim().split(/\s+/).filter(c => le >= 0 || isMoneyCol(c));
        const mcols = hcols.filter(isMoneyCol), di = hcols.findIndex(c => /^보증금/.test(c)), mi = mcols.findIndex(c => /^보증금/.test(c));
        const take = n => { const v = manOf(n, unit); if (v > 0) amts.push(v); };
        if (le >= 0) s.slice(le + 1).split('\n').forEach(ln => {
          const tk = ln.trim().split(/\s+/).filter(Boolean), money = tk.filter(t => MONEY.test(t)); if (!money.length) return;
          if (mcols.length <= 1 && money.length === 1) take(money[0]);
          else if (tk.length === hcols.length && MONEY.test(tk[di])) take(tk[di]);   // 머리글 칸과 줄 칸 수가 같음 → 보증금 칸 자리
          else if (money.length === mcols.length) take(money[mi]);                   // 금액 칸끼리 순서로
          else ambig = true; });
        else { const money = s.slice(h.index + h[0].length).trim().split(/\s+/).filter(t => MONEY.test(t)), k = Math.max(1, mcols.length);
          if (money.length && money.length % k === 0) for (let i = mi < 0 ? 0 : mi; i < money.length; i += k) take(money[i]); else if (money.length) ambig = true; }
        if (ambig) amts.length = 0; } }
    const sum = amts.reduce((a, b) => a + b, 0), none = !amts.length && /(내역\s*없음|부여\s*현황\s*없음|해당\s*없음)/.test(s);
    if (ambig) f.push({ lv: 'n', t: '보증금 칸과 차임(월세) 칸을 구분하지 못했어요', s: '표의 칸이 붙어 읽혀 어느 금액이 보증금인지 알 수 없어요. 금액을 짐작해 더하지 않았어요 — 표가 잘 보이게 다시 찍거나 원본을 확인해 주세요.' });
    else if (amts.length) f.push({ lv: sum > 0 ? 'y' : 'g', t: `확정일자를 받은 보증금 ${amts.length}건 · 합계 ${man(sum)}`, s: '나보다 먼저 확정일자를 받은 보증금은 경매 때 나보다 먼저 돌려받아요. 아래 "모아서 보기"에서 시세와 함께 계산해요.' });
    else if (none) f.push({ lv: 'g', t: '확정일자 받은 다른 계약이 없다고 나와요', s: '잔금 날 다시 한 번 확인하면 더 안전해요.' });
    else f.push({ lv: 'n', t: '보증금 금액을 읽지 못했어요', s: '표의 보증금 칸이 잘 보이게 다시 찍어 주세요.' });
    /* 읽지 못하면 seniorDep 없음(null) — 0원으로 확정해 '모아서 보기'를 초록으로 만들던 것(Codex P1 PR #134). '내역 없음'이 보일 때만 0원 */
    return { f, seniorDep: amts.length ? sum : none ? 0 : null, cnt: amts.length, unread: !amts.length && !none };
  }
  function readTax(s) {
    const t = s.replace(/\s+/g, ''), f = [];
    const none = /(체납액|미납액|미납국세|체납)[^0-9]{0,8}(없음|해당없음|0원)/.test(t) || /체납(사실)?이없음/.test(t);
    const amt = /(체납액|미납액|미납국세)[^0-9]{0,8}([\d,]{4,})원/.exec(t);
    if (amt && manOf(amt[2], '원') > 0) f.push({ lv: 'r', t: `밀린 세금 ${man(manOf(amt[2], '원'))}이 보여요`, s: '집이 경매되면 이 세금이 보증금보다 먼저 빠질 수 있어요. 잔금 전에 완납 확인서를 받는지 전문가와 상의해 주세요.' });
    else if (none) f.push({ lv: 'g', t: '밀린 세금이 없다고 나와요', s: '발급일 이후 새로 생긴 체납은 안 보여요. 발급일이 최근인지, 국세·지방세 둘 다인지 확인해 주세요.' });
    else f.push({ lv: 'n', t: '체납 여부를 읽지 못했어요', s: '"체납액" 칸이 잘 보이게 다시 찍어 주세요.' });
    const kinds = [/국세/.test(t) ? '국세' : '', /지방세/.test(t) ? '지방세' : ''].filter(Boolean);
    if (kinds.length === 1) f.push({ lv: 'y', t: `${kinds[0]}만 보여요`, s: `${kinds[0] === '국세' ? '지방세(위택스·주민센터)' : '국세(홈택스·세무서)'} 납세증명서도 함께 확인해 주세요.` });
    const ds = dates(s).sort(); if (ds.length) f.push({ lv: 'n', t: `서류 날짜 ${ds[ds.length - 1]}`, s: '계약일과 가까운 날짜에 뗀 서류인지 확인해 주세요.' });
    return { f };
  }
  /* 확인·설명서: 빠지면 안 되는 칸(주거용 서식 기준) — 글자가 안 보이면 '보이지 않아요' */
  const BROKER_FIELDS = [
    ['권리관계', /권리\s*관계/], ['토지이용계획·공법상 제한', /(토지\s*이용\s*계획|공법상)/], ['입지 조건', /입지\s*조건/], ['관리에 관한 사항(관리비)', /(관리에\s*관한|관리비)/],
    ['비선호시설', /비선호\s*시설/], ['거래 예정 금액', /거래\s*예정\s*금액/], ['취득 관련 조세', /취득\s*관련\s*조세|조세의\s*종류/], ['실제 권리관계·공시되지 않은 물건의 권리', /(실제\s*권리\s*관계|공시되지\s*않은)/]];
  const BROKER_LEASE = [['확정일자 부여현황 정보', /확정일자\s*부여\s*현황/], ['국세·지방세 체납 정보', /(국세|지방세)[^\n]{0,10}체납/], ['최우선변제금', /최우선\s*변제/], ['민간임대 등록 여부', /민간\s*임대/], ['계약갱신요구권 행사 여부', /계약\s*갱신\s*요구권/]];
  function readBroker(s) {
    const f = [], lease = /(임대차|임차|보증금|차임)/.test(s);
    const miss = BROKER_FIELDS.concat(lease ? BROKER_LEASE : []).filter(x => !x[1].test(s)).map(x => x[0]);
    if (miss.length) f.push({ lv: 'y', t: `보이지 않는 항목 ${miss.length}개: ${miss.join(', ')}`, s: '사진에서 못 읽었거나 비어 있는 칸이에요. 서명 전에 중개사에게 그 항목의 설명을 요청하고 내용을 채워 달라고 하세요.' });
    /* 항목 이름만 찾을 수 있어 빈 서식도 '모두 보여요'(초록)가 되던 것(Codex P2 PR #134) — 이름이 다 보여도 칸 내용은 '확인 필요'로 */
    else f.push({ lv: 'n', t: '주요 항목 이름은 모두 보여요', s: '각 칸에 실제 내용이 적혀 있는지(빈칸·"확인함"만 적힌 칸이 없는지), 근거 서류(등기부·건축물대장 등)를 함께 받았는지 직접 확인해 주세요.' });
    if (/(근저당|가압류|압류|신탁)/.test(s)) f.push({ lv: 'y', t: '권리관계에 근저당·압류·신탁 같은 말이 있어요', s: '금액과 말소 조건(잔금 때 갚고 지우는지)이 특약에 적혀 있는지 확인해 주세요.' });
    /* 전입 안 되는 집(대표 12/12 11:22 — '전입신고 안 되는 주거용 오피스텔'인데 최우선변제 가능이라고 한 사례): 용도·전입 불가 문구를 찾으면 맨 앞에 경고 */
    if (/전입\s*(신고)?\s*(이\s*)?(불가|안\s*됨|안\s*되는|불가능|금지)/.test(s) || /(업무\s*시설|근린\s*생활\s*시설)/.test(s)) f.unshift({ lv: 'r', t: '전입신고가 안 되거나 주택이 아닌 용도(업무시설·근린생활시설)라는 말이 보여요', s: '전입신고를 못 하면 대항력·우선변제권(최우선변제 포함)이 생기지 않고, 전세보증보험 가입과 공적 전세대출도 어려워요. 계약 전에 건축물대장 용도와 전입 가능 여부를 꼭 확인해요.' });
    if (/위반\s*건축물/.test(s) && !/위반\s*건축물\s*(아님|없음|해당\s*없음)/.test(s)) f.push({ lv: 'r', t: '위반건축물이라는 말이 보여요', s: '전세보증 가입이 거절될 수 있어요. 건축물대장으로 직접 확인해 주세요.' });
    return { f, miss, lease };
  }
  function readOther(k) { return { f: [{ lv: 'n', t: `${KINDS[k].n}이에요`, s: KINDS[k].why + ' 지금은 떼는 법과 항목 설명을 먼저 드려요(자세한 점검은 준비 중).' }] }; }
  /** read(kind, text) → { kind, n, tier, f:[...], 값 } */
  function read(kind, text) {
    const K = KINDS[kind]; if (!K) return null;
    const s = String(text || '');
    const r = kind === 'trust' ? readTrust(s) : kind === 'move' ? readMove(s) : kind === 'fixd' ? readFixd(s) : kind === 'tax' ? readTax(s) : kind === 'broker' ? readBroker(s) : readOther(kind);
    return Object.assign({ kind, n: K.n, tier: K.tier }, r);
  }
  /* ---------- 모아서 보기: (선순위 채권 + 선순위 보증금 + 내 보증금) ÷ 시세 ---------- */
  function combine(x) {
    x = x || {};
    const price = +x.price || 0, dep = +x.dep || 0, debt = +x.debt || 0, sdep = +x.seniorDep || 0;
    if (!(price > 0) || !(dep > 0)) return { ok: false, need: [!(price > 0) ? 'price' : '', !(dep > 0) ? 'dep' : ''].filter(Boolean) };
    const total = debt + sdep + dep, pct = Math.round(total / price * 1000) / 10;
    const miss = [!(debt > 0) && !x.regRead ? '등기부(채권최고액)' : '', !x.fixdRead ? '확정일자 부여현황(먼저 들어온 보증금)' : ''].filter(Boolean);
    /* ChatGPT 12/23 13:09 (4): 확정일자 부여현황을 못 읽었는데 먼저 들어온 보증금을 0원으로 보고 '괜찮아요'(초록)로 보이던 것 → 빠진 서류가 있으면 초록 대신 '확인 필요', 0원 대신 '확인 못 함' */
    const base = pct >= 90 ? 'r' : pct >= 80 ? 'y' : 'g', lv = miss.length && base === 'g' ? 'n' : base;
    const debtT = debt > 0 ? man(debt) : x.regRead ? '0원(등기부에 없음)' : '확인 못 함(등기부 미확인)', sdepT = !x.fixdRead ? '확인 못 함(확정일자 부여현황 미확인)' : man(sdep);
    return { ok: true, total, pct, lv, partial: miss.length > 0, head: miss.length ? `확인된 금액만 합치면 시세의 ${pct}%예요 — 빠진 서류가 있어 확정할 수 없어요` : `선순위와 내 보증금을 합치면 시세의 ${pct}%예요`,
      s: `채권최고액 ${debtT} + 먼저 들어온 보증금 ${sdepT} + 내 보증금 ${man(dep)} = ${miss.length ? '확인된 것만 ' : ''}${man(total)} · 시세 ${man(price)}. ${lv === 'r' ? '90% 이상이면 집값이 조금만 내려도 보증금을 다 돌려받지 못할 위험이 커요.' : lv === 'y' ? '80~90%는 주의가 필요한 구간이에요.' : lv === 'n' ? '빠진 서류의 금액이 더해지면 비율이 올라가요. 빠진 서류를 올린 뒤 다시 봐 주세요.' : '80% 미만이에요. 그래도 잔금 날 서류를 한 번 더 확인해 주세요.'}`,
      miss };
  }
  const LVT = { r: '위험', y: '주의', g: '괜찮아요', n: '확인 필요' };
  const EXPERT = '이 결과는 올린 서류의 글자를 읽어 정리한 참고 정보예요. 법률 판단이 아니니 계약 전에 공인중개사·법무사·변호사 등 전문가와 함께 확인해 주세요.';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function getHtml(kind) {
    const K = KINDS[kind]; if (!K) return '';
    return `<ol class="dck-get">${K.get.map(g => `<li>${esc(g.t)}${g.u ? ` <a href="${esc(g.u)}" target="_blank" rel="noopener">바로 가기 ›</a>` : ''}</li>`).join('')}</ol>`;
  }
  /** 한 서류 결과 HTML */
  function resultHtml(R) {
    if (!R) return '';
    return `<section class="dck"><h3>${esc(R.n)} — 확인 결과·주의할 점</h3><ul class="dck-f">${R.f.map(x => `<li class="lv-${x.lv}"><b>${LVT[x.lv]}</b> ${esc(x.t)}<small>${esc(x.s)}</small></li>`).join('')}</ul>
      <details><summary>이 서류 떼는 법</summary>${getHtml(R.kind)}</details><p class="dck-x">${esc(EXPERT)}</p></section>`;
  }
  /** 전체 안내(전세 안전 점검 화면 '계약 전 서류' 칸) — 1차 다섯 가지 먼저, 2차는 아래 */
  function guideHtml(o) {
    o = o || {};
    const item = k => `<details class="dck-g"><summary><b>${esc(KINDS[k].n)}</b></summary><p>${esc(KINDS[k].why)}</p>${getHtml(k)}</details>`;
    return `<section class="dck-all"><h3>계약 전에 떼어 볼 서류</h3><p class="dck-l">${o.upload ? '아래 서류를 떼어 사진이나 PDF로 내 비서에 올리면, 이 기기 안에서 읽어 확인 결과·주의할 점을 알려 드려요. 올린 서류는 어디에도 저장하지 않아요.' : '서류마다 왜 필요한지, 어디서 누가 뗄 수 있는지 정리했어요. 사진·PDF로 올려 읽어 주는 기능은 공개 준비 중이에요.'}</p>
      ${ORDER.filter(k => KINDS[k].tier === 1).map(item).join('')}<p class="dck-l" style="margin-top:10px">매매·신고 서류</p>${ORDER.filter(k => KINDS[k].tier === 2).map(item).join('')}<p class="dck-x">${esc(EXPERT)}</p></section>`;
  }
  const CSS = '.dck,.dck-all{margin:12px 0;border:1px solid #E5E8EB;border-radius:14px;padding:12px 14px;background:#fff}.dck h3,.dck-all h3{margin:0 0 8px;font-size:16px}'
    + '.dck-f{list-style:none;margin:0;padding:0}.dck-f li{margin:6px 0;line-height:1.55;font-size:14.5px;word-break:keep-all}.dck-f small{display:block;color:#4E5968;font-size:13px}'
    + '.dck-f b{display:inline-block;min-width:56px;margin-right:4px;font-size:12.5px;border-radius:8px;padding:1px 6px;text-align:center}.lv-r b{background:#FDECEC;color:#C2410C}.lv-y b{background:#FFF4DB;color:#8A5A00}.lv-g b{background:#E8F6EE;color:#1B7A43}.lv-n b{background:#F2F4F6;color:#4E5968}'
    + '.dck-get{margin:6px 0;padding-left:20px;font-size:14px;line-height:1.6}.dck-get a{color:#2F6BFF}.dck-g{margin:6px 0}.dck-g p{margin:4px 0;font-size:14px;line-height:1.6;color:#333D4B}.dck-l{font-size:13.5px;color:#4E5968;margin:0 0 6px}.dck-x{font-size:12.5px;color:#6B7684;margin:8px 0 0}';
  const API = { KINDS, ORDER, detect, read, combine, man, manOf, dates, resultHtml, guideHtml, getHtml, LVT, EXPERT, CSS, BROKER_FIELDS, BROKER_LEASE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_DOCCHK = API;
})(typeof window !== 'undefined' ? window : globalThis);
