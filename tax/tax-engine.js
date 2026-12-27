/* 집예보 세금 계산 엔진 (양도소득세 · 취득세)  — 브라우저 안에서만 계산, 서버 전송 없음
   ───────────────────────────────────────────────────────────────────────────
   기준: 2026년 11월 21일 현재 시행 법령 (최초 확인 2026-11-17, 전수 재점검 2026-11-20, 생애최초 감면·상속공제·일시적 2주택 취득세 2026-11-21 — 출처·확인일은 docs/tax_rules_sources.md,
   공식 산식 대조 테스트 tools/tax-official-test.js). 이 엔진이 정확히 계산하지 못하는 경우는 SCOPE(아래)로 화면에 '세무사 확인 필요' 안내.

   [양도소득세] 소득세법 (법률), 소득세법 시행령 (대통령령)
   - 기본세율: 소득세법 제55조 제1항 (2023.1.1 이후 양도분 구간: 1,400만/5,000만/8,800만/1.5억/3억/5억/10억)
       6% / 15%(누진공제 126만) / 24%(576만) / 35%(1,544만) / 38%(1,994만) / 40%(2,594만) / 42%(3,594만) / 45%(6,594만)
   - 주택 단기 양도: 제104조 제1항 제2호·제3호 — 보유 1년 미만 70%, 1년 이상 2년 미만 60% (2021.6.1 이후 양도분)
   - 다주택 중과: 제104조 제7항 — 조정대상지역 주택, 1세대 2주택 기본세율+20%p, 3주택 이상 +30%p.
       단기세율과 비교해 큰 세액(같은 항 단서). 중과 대상은 장기보유특별공제 배제(제95조 제2항 단서).
       한시 배제(유예)는 2022.5.10~2026.5.9 양도분까지였고 연장 없이 종료
       (소득세법 시행령 제167조의10·제167조의11, 대통령령 제36129호 2026.3.1 시행 / 2026.4.23 공포 개정령의
        경과규정: 2026.5.9까지 계약·토지거래허가 신청분은 2026.9.9 또는 2026.11.9까지 양도 시 배제 — 두 기한 모두 지남).
   - 1세대1주택 비과세: 제89조 제1항 제3호, 시행령 제154조 — 2년 이상 보유, 취득 당시 조정대상지역이면 2년 이상 거주
       (2017.8.3 이후 취득분). 보유기간은 취득일부터 기산(최종 1주택 재기산 규정은 시행령 제154조 제5항 단서 삭제,
       2022.5.10 이후 양도분부터 폐지 — 대통령령 제32654호 2022.5.31).
   - 고가주택: 제89조 제1항 제3호, 시행령 제156조 — 양도가액 12억 원 초과분만 과세
       과세 양도차익 = 양도차익 × (양도가액 − 12억) ÷ 양도가액 (시행령 제160조)
   - 일시적 2주택: 시행령 제155조 제1항 — 종전주택 취득 후 1년 이상 지나 신규주택 취득, 신규주택 취득일부터 3년 이내 종전주택 양도.
       2026.10.1 시행 개정 시행령(국무회의 2026.9.29 의결): 조정대상지역 종전주택 보유 중 조정대상지역 신규주택을
       2026.8.4 이후 취득한 경우 2026.10.1 이후 양도분은 2년 이내 (2026.8.3 이전 취득·계약금 지급분은 3년 유지).
   - 장기보유특별공제: 제95조 제2항 표1(보유 3년 이상 연 2%, 15년 이상 30%),
       표2(1세대1주택·2년 이상 거주: 보유 연 4% 최대 40% + 거주 연 4% 최대 40%, 거주 2~3년은 보유 3년 이상일 때 8%)
   - 기본공제 연 250만 원: 제103조. 같은 해 둘 이상 양도 시 비교과세: 제104조 제5항.
   - 지방소득세(양도소득분): 지방세법 제103조의3 — 양도소득 과세표준 × 국세 세율의 10분의 1.
   - 2026 세제개편(소득세법 일부개정법률안 대안, 2026.12.2 국회 본회의 가결 · 공포 전): 양도일 기준 규칙표 CGT_RULES(아래)로 반영.
       2027년 양도분 다주택 중과 +5·10%p, 2028년 +10·15%p(2년 이상 보유), 2029년 원래대로.
       주택 장기보유특별공제 → 장기거주 소득공제: 2027년 양도분까지 현행, 2028년 보유 연2%+거주 연6%·한도 20억,
       2029년부터 거주 연8%만·한도 10억(인별 연간·양도 물건별). 10년 이상 거주·양도가액 30억 이하 1세대1주택 기본공제 2,500만.
       근거·확인 범위: 엔진 저장소 docs/collab/38-tax-reform-2026.md (엔진 이슈 #166).

   [취득세] 지방세법 제11조 제1항 제8호(주택 유상거래 1~3%), 제13조의2(다주택 중과 8%·12%),
       지방세법 제151조(지방교육세), 농어촌특별세법 제5조(전용 85㎡ 초과 주택). 일시적 2주택: 지방세법 시행령 제28조의5(조정→조정 2년, 그 밖 3년).
       생애최초 감면: 지방세특례제한법 제36조의3 (아래 acqTax 머리말). */
(function (root) {
  'use strict';
  const EOK = 100000000;          // 1억
  const HIGH_PRICE = 12 * EOK;    // 고가주택 기준 12억
  const BASIC_DED = 2500000;      // 기본공제 250만
  const GRACE_FROM = '2022-05-10', GRACE_TO = '2026-05-09';  // 중과 한시 배제 기간(종료)
  /* ---------- 양도일 기준 규칙표 (2026 세제개편 — 엔진 #166, 근거 docs/collab/38-tax-reform-2026.md) ----------
     status: 'now'(시행 중) · 'bill'(정부안·국회 처리 확인 필요) · 'passed'(국회 통과·확정 — 공포 전 포함)
     계산 방법 law: 'auto'(기본: 시행 중 + 국회 통과·확정 규칙) · 'current'(지금 법이 그대로 간다면) · 'reform'(정부안까지 모두 적용) */
  /* 세법 개편 상태는 이 REFORM 한 곳에서만 정하고, 화면 문구(규칙 이름·안내 줄·tax/index.html 의 [data-law-reform])는 모두 여기서 만든다
     (전체 점검 12/25 #654 15번: 한 화면에 '공포 전'·'확정'·'심의 중'이 섞여 나오던 것).
     2026-12-26 확인: 국가법령정보센터 연혁 — 소득세법 법률 제22151호·종합부동산세법 법률 제22153호·조세특례제한법 제22152호, 2026.12.22 공포
       (소득세법 시행 2027.1.1, 제95조 장기거주·장기보유 소득공제는 2028.1.1 — 부칙 제1조). 원문 대조 결과는 docs/tax_reform_2026_law.md */
  const REFORM = { status: 'passed', checked: '2026-12-27', passedOn: '2026-12-02', promulgated: true, promulgatedOn: '2026-12-22', lawNo: '소득세법 법률 제22151호 · 종합부동산세법 법률 제22153호',
    src: 'docs/tax_reform_2026_law.md' };
  const koD0 = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? (+m[1]) + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일' : ''; };
  const PASSED_T = REFORM.promulgated ? '국회 통과·공포' : '국회 통과·공포 전';
  REFORM.note = koD0(REFORM.passedOn) + ' 국회 본회의 통과' + (REFORM.promulgated ? (REFORM.promulgatedOn ? ' · ' + koD0(REFORM.promulgatedOn) + ' 공포' : ' · 공포') : '(공포 전)');
  const RULE_STATUS = { now: '시행 중', bill: '정부안·국회 처리 확인 필요', passed: PASSED_T };
  /* '2026년 12월 2일 국회를 통과한(공포 전)' · 공포 뒤 '2026년 12월 2일 국회를 통과하고 2026년 12월 30일 공포된' */
  const PASSED_PH = koD0(REFORM.passedOn) + ' 국회를 통과' + (REFORM.promulgated ? '하고 ' + (REFORM.promulgatedOn ? koD0(REFORM.promulgatedOn) + ' ' : '') + '공포된' : '한(공포 전)');
  /** 화면 안내 한 줄: 2027년 이후 양도분에 넣은 세법 개편과 그 상태(확인한 날) */
  function reformLine() {
    if (REFORM.status === 'bill') return '2027년 이후 양도분은 국회에서 처리 중인 2026년 세제개편안이 통과되면 달라질 수 있어, 현재 시행 중인 법으로 계산했어요(' + koD0(REFORM.checked) + ' 확인).';
    return '2027년 이후 양도분은 ' + PASSED_PH + ' 2026년 세제개편(다주택 중과 한시 완화, 2028년 장기보유특별공제 거주 중심 개편 등)을 넣어 계산했어요(' + koD0(REFORM.checked) + ' 확인).'
      + (REFORM.promulgated ? '' : ' 공포된 법률 원문과 다르면 달라질 수 있어요.');
  }
  const CGT_RULES = [
    { id: 'now', from: '0000-01-01', status: 'now', what: '장기보유특별공제 표1(보유 연 2%, 최대 30%)·표2(1세대1주택 보유 연 4% + 거주 연 4%, 최대 80%, 한도 없음), 기본공제 250만 원',
      src: '소득세법 제95조·제103조' },
    /* 부칙 제14조 제2항(법률 제22151호): 2026.5.10~12.31 양도분이라도 2027.1.1 이후 제105조 예정신고·제110조 확정신고를 하면
       종전 제104조 제7항 대신 기본세율 + 5%p(3주택 이상 10%p). 기준은 양도한 달이 아니라 '실제 신고 시점' → 규칙표가 아니라 calcCGT 의 fileAfter2027 입력으로 판단(ChatGPT #742 C·D).
       대상 주택(보유기간 등)은 제104조 제8항의 대통령령 위임 — 시행령 전이라 '보유 2년 이상'은 가정(minHold). */
    { id: 'heavy27', from: '2027-01-01', to: '2027-12-31', status: REFORM.status, heavy: { two: 0.05, three: 0.10, minHold: 2 },
      what: '조정대상지역 다주택 중과 한시 완화: 2주택 +5%p, 3주택 이상 +10%p(대상 주택은 시행령 위임 — 보유 2년 이상으로 가정)', src: '소득세법 제104조 제8항(법률 제22151호, 2027.1.1 시행)' },
    { id: 'heavy28', from: '2028-01-01', to: '2028-12-31', status: REFORM.status, heavy: { two: 0.10, three: 0.15, minHold: 2 },
      what: '조정대상지역 다주택 중과 한시 완화: 2주택 +10%p, 3주택 이상 +15%p(대상 주택은 시행령 위임 — 보유 2년 이상으로 가정)', src: '소득세법 제104조 제8항(법률 제22151호, 2027.1.1 시행)' },
    { id: 'ltd28', from: '2028-01-01', to: '2028-12-31', status: REFORM.status, ltd: { one: { hold: 0.02, resid: 0.06 }, gen: { hold: 0.01, holdMax: 0.15, resid: 0.02, residMax: 0.30 }, cap: 20 * 100000000 },
      what: '장기거주 소득공제(중간 단계): 1세대1주택 보유 연 2% + 거주 연 6%(최대 80%), 그 밖 주택 보유 연 1%(최대 15%) 또는 거주 연 2%(최대 30%), 공제 한도 20억 원', src: '소득세법 제95조 제4항~제8항(법률 제22151호, 2028.1.1 시행 — 부칙 제1조·제11조)' },
    { id: 'ltd29', from: '2029-01-01', status: REFORM.status, ltd: { one: { hold: 0, resid: 0.08 }, gen: { hold: 0, holdMax: 0, resid: 0.02, residMax: 0.30 }, cap: 10 * 100000000 },
      what: '장기거주 소득공제(본격 시행): 보유기간 공제 없음, 1세대1주택 거주 연 8%(최대 80%), 그 밖 주택 거주 연 2%(최대 30%), 공제 한도 10억 원', src: '소득세법 제95조 제4항~제8항(법률 제22151호, 2028.1.1 시행 — 부칙 제1조·제11조)' },
    { id: 'basic27', from: '2027-01-01', status: REFORM.status, basic: { amt: 25000000, residY: 10, maxPrice: 30 * 100000000 },
      what: '보유기간 중 10년 이상 거주·양도가액 30억 원 이하 1세대1주택 기본공제 250만 → 2,500만 원(2027년 양도분부터 — 부칙 제13조 "이 법 시행 이후 양도하는 경우부터")', src: '소득세법 제103조 제1항 단서·부칙 제13조(법률 제22151호)' }
  ];
  /** 양도일·계산 방법에 맞는 규칙 [{...}] (현행 'now' 는 항상 포함) */
  function rulesAt(date, law) {
    law = law || 'auto';
    return CGT_RULES.filter(r => r.id === 'now' || (law !== 'current' && date >= r.from && (!r.to || date <= r.to) && (law === 'reform' || r.status !== 'bill')));
  }
  const BRACKETS = [ // [상한, 세율, 누진공제]
    [14000000, 0.06, 0], [50000000, 0.15, 1260000], [88000000, 0.24, 5760000], [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000], [500000000, 0.40, 25940000], [1000000000, 0.42, 35940000], [Infinity, 0.45, 65940000]
  ];

  /* ---------- 날짜 ---------- */
  const pad = n => String(n).padStart(2, '0');
  const toStr = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
  const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  function addMonths(s, n) {
    const { y, m, d } = parse(s);
    const t = (y * 12 + (m - 1)) + n, ny = Math.floor(t / 12), nm = t % 12 + 1;
    return ny + '-' + pad(nm) + '-' + pad(Math.min(d, lastDay(ny, nm)));
  }
  const addYears = (s, n) => addMonths(s, n * 12);
  const addDays = (s, n) => { const { y, m, d } = parse(s); return toStr(new Date(Date.UTC(y, m - 1, d + n))); };
  /** 만 기간(년): 취득일의 응당일이 양도일 이전이거나 같으면 1년 (보유기간 취득일~양도일, 소득세법 제95조 제4항) */
  function fullYears(a, b) { let n = 0; while (addYears(a, n + 1) <= b) n++; return n; }
  function fullMonths(a, b) { let n = 0; if (b < a) return 0; while (addMonths(a, n + 1) <= b) n++; return n; }
  const todayStr = () => { const t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); };

  /* ---------- 세율 ---------- */
  function basicTax(base, addPt) {
    if (base <= 0) return 0;
    for (const [cap, r, ded] of BRACKETS) if (base <= cap) return base * (r + (addPt || 0)) - ded;
    return 0;
  }
  function bracketRate(base) { for (const [cap, r] of BRACKETS) if (base <= cap) return r; return 0.45; }
  /** 자산 하나의 산출세액 (세율 종류에 따라) */
  function taxBy(kind, heavy, base) {
    if (base <= 0) return 0;
    const heavyTax = basicTax(base, heavy);
    if (kind === 'short70') return Math.max(base * 0.70, heavy ? heavyTax : 0);
    if (kind === 'short60') return Math.max(base * 0.60, heavy ? heavyTax : 0);
    return heavyTax;
  }
  const won = v => Math.floor(v + 1e-6);   // 원 미만 버림 (부동소수 오차 보정)
  const man = v => { const w = Math.round(Math.abs(v) / 10000), e = Math.floor(w / 10000), m = w % 10000;
    return (e ? e.toLocaleString('ko-KR') + '억' + (m ? ' ' : '') : '') + (m || !e ? m.toLocaleString('ko-KR') + '만' : '') + ' 원'; };

  /* ---------- 일시적 2주택 ---------- */
  function tempTwoDeadline(oldAcq, oldAdjAtNewAcq, newAcq, newAdj) {
    // 2026.10.1 이후 양도 + 조정→조정 + 신규 2026.8.4 이후 취득 → 2년, 그 밖 3년
    const short = oldAdjAtNewAcq === true && newAdj === true && newAcq >= '2026-08-04';
    const years = short ? 2 : 3;
    let end = addDays(addYears(newAcq, years), 0);
    return { years, end, shortRule: short, before1y: newAcq < addYears(oldAcq, 1) };
  }

  /**
   * 양도소득세 1건 계산
   * p: { acqDate, acqPrice, saleDate, salePrice, expenses, residMonths, houses(1|2|3), acqAdj(bool), saleAdj(bool),
   *      tempTwo: null | { newAcqDate, newAdj(bool), oldAdjAtNewAcq(bool) }, noBasicDed(bool), law('auto'|'current'|'reform') }
   *  결과에 rules(적용된 규칙 id), basicDed, ltdCap, ltdName 을 담아요.
   */
  function calcCGT(p) {
    const R = calcCGT0(p);
    /* 부칙 제14조 제2항 — 신고 시점을 모르면 '2027년 이후 신고' 결과도 함께(ChatGPT #742 D: 미확인 시 두 조건별 금액) */
    if (R.fileRule && !R.fileRule.known) { const a = calcCGT0(Object.assign({}, p, { fileAfter2027: true }));
      R.alt = { key: 'fileAfter2027', label: '2027년 1월 1일 이후 예정·확정신고하면', total: a.total, tax: a.tax, local: a.local, heavy: a.heavy, diff: R.total - a.total }; }
    return R;
  }
  function calcCGT0(p) {
    const R = { reasons: [], notes: [], exempt: 'none', heavy: 0, kind: 'basic', ltdRate: 0, ltdTable: 0, law: p.law || 'auto' };
    const RS = rulesAt(p.saleDate, R.law), rLtd = RS.filter(r => r.ltd).pop(), rHeavy = RS.filter(r => r.heavy).pop(), rBasic = RS.filter(r => r.basic).pop();
    R.rules = RS.map(r => r.id); R.ruleStatus = RS.some(r => r.status === 'bill') ? 'bill' : RS.some(r => r.status === 'passed') ? 'passed' : 'now';
    R.ltdName = rLtd ? '장기거주 소득공제' : '장기보유특별공제'; R.ltdCap = rLtd ? rLtd.ltd.cap : 0; R.basicDed = p.noBasicDed ? 0 : BASIC_DED;
    const gain = p.salePrice - p.acqPrice - (p.expenses || 0);
    const holdY = fullYears(p.acqDate, p.saleDate);
    const residM = Math.max(0, Math.floor(p.residMonths || 0)), residY = Math.floor(residM / 12);
    Object.assign(R, { gain, holdY, residY, residM });
    // 보유기간 응당일 경계(2년 비과세·1년/2년 단기세율·3년 장특공): 하루 차이로 결과가 갈리므로 확인 권고
    for (const n of [1, 2, 3]) { const ann = addYears(p.acqDate, n);
      if (p.saleDate === ann || p.saleDate === addDays(ann, -1)) { R.notes.push('양도일(잔금일)이 취득 ' + n + '년 응당일(' + ann + ') 바로 전후라 보유기간 계산 방식(초일 산입)에 따라 결과가 달라질 수 있어요. 응당일 다음 날 이후로 잔금일을 잡거나 세무사 확인이 필요해요.'); break; } }
    if (p.saleDate < '2023-01-12') R.notes.push('2023년 1월 12일 이전 양도분은 일시적 2주택 기한 등 당시 규정이 달라 이 계산과 다를 수 있습니다.');

    // 1) 1세대1주택(또는 일시적 2주택 종전주택) 비과세 요건
    let oneHouse = p.houses === 1, tt = null;
    if (!oneHouse && p.houses === 2 && p.tempTwo && p.tempTwo.newAcqDate) {
      tt = tempTwoDeadline(p.acqDate, p.tempTwo.oldAdjAtNewAcq, p.tempTwo.newAcqDate, p.tempTwo.newAdj);
      R.tempTwo = tt;
      if (tt.before1y) R.reasons.push('일시적 2주택 특례 불가: 새 집을 종전 집 취득 후 1년이 지나기 전에 취득했습니다 (시행령 제155조 제1항).');
      else if (p.saleDate > tt.end) R.reasons.push('일시적 2주택 특례 불가: 새 집 취득일부터 ' + tt.years + '년(' + tt.end + '까지) 안에 팔아야 합니다.');
      else { oneHouse = true; R.reasons.push('일시적 2주택: 새 집 취득일부터 ' + tt.years + '년 안(' + tt.end + '까지)에 종전 집을 팔면 1주택처럼 비과세 판정을 받습니다' + (tt.shortRule ? ' (조정대상지역끼리 2026.8.4 이후 취득분이라 2년 적용).' : '.'));
        if (tt.shortRule) R.notes.push('새 집을 2026년 8월 3일 이전에 계약하고 계약금을 냈다면, 또는 새 집을 산 뒤에 그 지역이 조정대상지역으로 지정됐다면 3년이 적용돼요(개정 시행령 경과규정). 이 계산은 취득일만 보고 2년으로 잡았으니 해당하면 세무사 확인이 필요해요.'); }
    }
    let exemptOK = false;
    if (oneHouse) {
      const needResid = p.acqAdj === true && p.acqDate >= '2017-08-03';
      const holdOK = holdY >= 2, residOK = !needResid || residM >= 24;
      exemptOK = holdOK && residOK;
      if (!holdOK) R.reasons.push('비과세 요건 미충족: 2년 이상 보유해야 합니다 (현재 계산상 보유 ' + holdY + '년).');
      if (needResid && !residOK) R.reasons.push('비과세 요건 미충족: 취득 당시 조정대상지역이라 2년 이상 거주해야 합니다 (거주 ' + residM + '개월).');
      if (exemptOK) R.reasons.push('1세대1주택 비과세 요건 충족: 보유 ' + holdY + '년' + (needResid ? ', 거주 ' + residY + '년 (취득 당시 조정대상지역이라 거주 요건 적용)' : ' (취득 당시 비조정대상지역이라 거주 요건 없음)') + '.');
    }
    R.exemptOK = exemptOK;

    if (gain <= 0) { R.reasons.push('양도차익이 없어 낼 세금이 없습니다.'); return finish(R, 0, 0, 0, 0, p); }
    let taxable = gain;
    if (exemptOK) {
      if (p.salePrice <= HIGH_PRICE) { R.exempt = 'full'; R.reasons.push('양도가액 12억 원 이하라 전액 비과세입니다.'); return finish(R, 0, 0, 0, 0, p); }
      R.exempt = 'partial';
      taxable = won(gain * (p.salePrice - HIGH_PRICE) / p.salePrice);
      R.reasons.push('양도가액이 12억 원을 넘는 고가주택이라 12억 초과 비율(' + ((p.salePrice - HIGH_PRICE) / p.salePrice * 100).toFixed(2) + '%)만큼만 과세합니다.');
    }

    // 2) 중과 판정 (양도일 기준 조정대상지역)
    if (!exemptOK && p.houses >= 2 && p.saleAdj === true) {
      if (p.saleDate >= GRACE_FROM && p.saleDate <= GRACE_TO) R.reasons.push('다주택 중과 한시 배제 기간(2022.5.10~2026.5.9) 양도분이라 중과하지 않습니다.');
      else if (p.saleDate >= '2018-04-01') { R.heavy = p.houses >= 3 ? 0.30 : 0.20;
        const gap26 = !rHeavy && R.law !== 'current' && p.saleDate >= '2026-05-10' && p.saleDate <= '2026-12-31';
        if (rHeavy && holdY >= rHeavy.heavy.minHold) { R.heavy = p.houses >= 3 ? rHeavy.heavy.three : rHeavy.heavy.two;
          R.reasons.push(p.saleDate.slice(0, 4) + '년 양도분 다주택 중과 한시 완화(' + RULE_STATUS[rHeavy.status] + ', 소득세법 제104조 제8항): 기본세율에 ' + Math.round(R.heavy * 100) + '%p만 더합니다.');
          R.notes.push('한시 완화 대상 주택(보유기간 등)은 시행령으로 정해져요(제104조 제8항 위임, 시행령 전). 이 계산은 2년 이상 보유하면 대상이라고 가정했어요.'); }
        else if (gap26 && holdY >= 2) {
          /* 부칙 제14조 제2항: 실제 신고 시점으로 판단 — fileAfter2027 true(2027.1.1 이후 예정·확정신고) / false(2026년에 신고 끝) / 모름(두 결과 모두) */
          const eased = p.houses >= 3 ? 0.10 : 0.05;
          R.fileRule = { eased, full: R.heavy, known: p.fileAfter2027 === true || p.fileAfter2027 === false };
          if (p.fileAfter2027 === true) { R.heavy = eased; R.reasons.push('2026년 5월 10일~12월 31일 양도분을 2027년 1월 1일 이후 예정·확정신고하므로 중과가 ' + Math.round(eased * 100) + '%p로 줄어요(개정 소득세법 부칙 제14조 제2항).'); }
          else R.reasons.push('양도일에 조정대상지역이고 ' + (p.houses >= 3 ? '3주택 이상' : '2주택') + '이라 기본세율에 ' + Math.round(R.heavy * 100) + '%p를 더합니다(소득세법 제104조 제7항)' + (p.fileAfter2027 === false ? ' — 2026년 안에 신고를 마쳐 부칙 제14조 제2항 완화를 받지 못해요.' : '.'));
          if (p.fileAfter2027 == null) R.notes.push('2027년 1월 1일 이후에 예정신고(판 달 말일부터 2개월 안)나 확정신고(다음 해 5월)를 하면 중과가 +' + Math.round(eased * 100) + '%p로 줄어요(개정 소득세법 부칙 제14조 제2항). 신고 시점을 몰라 원래 중과(+' + Math.round(R.heavy * 100) + '%p)로 계산했어요 — 아래 \'2027년 이후 신고하면\' 금액도 함께 봐 주세요.');
          R.notes.push('완화 대상 주택(보유기간 등)은 시행령으로 정해져요(제104조 제8항 위임). 2년 이상 보유하면 대상이라고 가정했어요.'); }
        else R.reasons.push('양도일에 조정대상지역이고 ' + (p.houses >= 3 ? '3주택 이상' : '2주택') + '이라 기본세율에 ' + Math.round(R.heavy * 100) + '%p를 더합니다 (소득세법 제104조 제7항' + (rHeavy ? ', 보유 2년 미만이라 한시 완화 대상이 아니라고 봤어요(시행령 전 가정)' : ', 2026.5.10 이후 양도분 중과 재개') + ').');
        R.notes.push('중과 제외 주택(수도권·광역시·세종 밖 공시가격 3억 원 이하 주택, 장기임대주택, 상속주택, 혼인·봉양 합가 등 — 소득세법 시행령 제167조의10·제167조의11)이나 주택 수에서 빠지는 집이 있으면 중과가 안 될 수 있어요. 해당하면 세무사 확인이 필요해요.'); }
    } else if (!exemptOK && p.houses >= 2) R.reasons.push('양도일에 조정대상지역이 아니어서 다주택이어도 중과하지 않습니다.');

    // 3) 장기보유특별공제 (2028년 양도분부터 장기거주 소득공제 — 규칙표 ltd28·ltd29)
    if (R.heavy > 0) R.reasons.push('중과 대상이라 ' + R.ltdName + '를 받을 수 없습니다.');
    else if (holdY < 3) R.reasons.push('보유 3년 미만이라 ' + R.ltdName + '가 없습니다.');
    else if (rLtd) {
      const L = rLtd.ltd, yr = p.saleDate.slice(0, 4);
      if (exemptOK && residY >= 2) {
        const hold = Math.round(Math.min(holdY, 10) * L.one.hold * 100) / 100, res = Math.round(Math.min(residY, 10) * L.one.resid * 100) / 100;
        R.ltdRate = Math.min(0.8, Math.round((hold + res) * 100) / 100); R.ltdTable = 2; R.ltdHold = hold; R.ltdResid = res;
        R.reasons.push(yr + '년 양도분 장기거주 소득공제(1세대1주택, ' + RULE_STATUS[rLtd.status] + '): ' + (L.one.hold ? '보유 ' + holdY + '년 ' + Math.round(hold * 100) + '% + ' : '보유기간 공제 없음, ') + '거주 ' + residY + '년 ' + Math.round(res * 100) + '% = ' + Math.round(R.ltdRate * 100) + '%.');
      } else {
        const hold = Math.min(Math.min(holdY, 15) * L.gen.hold, L.gen.holdMax), res = residY >= 2 ? Math.min(Math.min(residY, 15) * L.gen.resid, L.gen.residMax) : 0;
        R.ltdRate = Math.round(Math.max(hold, res) * 100) / 100; R.ltdTable = 1; R.ltdHold = hold; R.ltdResid = res;
        R.reasons.push(yr + '년 양도분 장기거주 소득공제(일반, ' + RULE_STATUS[rLtd.status] + '): ' + (L.gen.hold ? '보유 ' + holdY + '년 ' + Math.round(hold * 100) + '%와 ' : '보유기간 공제 없음, ') + '거주 ' + residY + '년 ' + Math.round(res * 100) + '% 중 ' + Math.round(R.ltdRate * 100) + '%.');
      }
    } else if (exemptOK && residY >= 2) {
      const hold = Math.min(holdY, 10) * 0.04;
      const res = residY >= 3 ? Math.min(residY, 10) * 0.04 : 0.08;
      R.ltdRate = Math.round((hold + res) * 100) / 100; R.ltdTable = 2; R.ltdHold = hold; R.ltdResid = res;
      R.reasons.push('장기보유특별공제 표2(1세대1주택): 보유 ' + holdY + '년 ' + Math.round(hold * 100) + '% + 거주 ' + residY + '년 ' + Math.round(res * 100) + '% = ' + Math.round(R.ltdRate * 100) + '%.');
    } else {
      R.ltdRate = Math.round(Math.min(holdY, 15) * 0.02 * 100) / 100; R.ltdTable = 1;
      R.reasons.push('장기보유특별공제 표1(일반): 보유 ' + holdY + '년 ' + Math.round(R.ltdRate * 100) + '%' + (exemptOK ? ' (거주 2년 미만이라 표2를 쓰지 못합니다)' : '') + '.');
    }
    let ltd = won(taxable * R.ltdRate);
    if (R.ltdCap && ltd > R.ltdCap) { R.ltdUncapped = ltd; ltd = R.ltdCap; R.ltdCapped = true;
      R.reasons.push(p.saleDate.slice(0, 4) + '년 양도분은 공제 한도가 ' + man(R.ltdCap) + '이라 공제액 ' + man(R.ltdUncapped) + ' 중 ' + man(R.ltdCap) + '만 뺍니다(인별 연간·양도 물건별 한도).'); }
    const income = taxable - ltd;
    if (rBasic && !p.noBasicDed && exemptOK && residY >= rBasic.basic.residY && p.salePrice <= rBasic.basic.maxPrice && p.relatedParty === true)
      R.relatedExcluded = true, R.reasons.push('가족 등 특수관계인에게 파는 경우라 10년 거주 1주택 기본공제 2,500만 원을 받지 못하고 250만 원만 빼요(소득세법 제103조 제1항 단서 — 대통령령으로 정하는 특수관계인 양도 제외).');
    else if (rBasic && !p.noBasicDed && exemptOK && residY >= rBasic.basic.residY && p.salePrice <= rBasic.basic.maxPrice) {
      const sh = p.share > 0 && p.share < 1 ? p.share : 1;
      R.basicDed = BASIC_DED + won((rBasic.basic.amt - BASIC_DED) * sh); R.basicLong = R.basicDed - BASIC_DED;
      if (sh < 1) R.notes.push('공동소유라 늘어난 공제(2,250만 원)를 지분 ' + Math.round(sh * 1000) / 10 + '%만큼만 넣었어요(제103조 제1항 단서 — 안분 방법은 시행령으로 정해져요).');
      if (p.relatedParty == null) R.notes.push('가족 등 특수관계인에게 파는 경우는 기본공제 2,500만 원이 아니라 250만 원이에요(제103조 제1항 단서). 남에게 판다고 보고 계산했어요.');
      R.notes.push('늘어난 공제(250만 원 넘는 부분)는 이 장기거주주택의 양도소득에서만 빼요 — 같은 해 다른 양도에는 못 써요.');
      R.reasons.push('보유기간 중 10년 이상 거주·양도가액 30억 원 이하 1세대1주택이라 기본공제 ' + man(R.basicDed) + '(소득세법 제103조 제1항 단서, ' + RULE_STATUS[rBasic.status] + ').'); }
    const base = Math.max(0, income - R.basicDed);

    // 4) 세율
    R.kind = holdY < 1 ? 'short70' : holdY < 2 ? 'short60' : 'basic';
    if (R.kind === 'short70') R.reasons.push('보유 1년 미만 주택이라 70% 단일세율' + (R.heavy ? '과 중과세율 중 큰 세액' : '') + '을 적용합니다.');
    if (R.kind === 'short60') R.reasons.push('보유 1년 이상 2년 미만 주택이라 60% 단일세율' + (R.heavy ? '과 중과세율 중 큰 세액' : '') + '을 적용합니다.');
    const tax = won(taxBy(R.kind, R.heavy, base));
    return finish(R, taxable, ltd, income, base, p, tax);
  }
  function finish(R, taxable, ltd, income, base, p, tax) {
    tax = tax || 0;
    const local = won(tax * 0.1);
    Object.assign(R, { taxableGain: taxable, ltd, income, base, tax, local, total: tax + local });
    R.rateText = !base ? '-' : R.kind === 'short70' ? '70%' + (R.heavy ? ' 또는 중과' : '') : R.kind === 'short60' ? '60%' + (R.heavy ? ' 또는 중과' : '')
      : Math.round(bracketRate(base) * 100) + '%' + (R.heavy ? ' + ' + R.heavy * 100 + '%p' : '');
    return R;
  }

  /* ---------- 매도 시점 타임라인 ---------- */
  /**
   * h: { acqDate, acqPrice, price(현재 시세), expenses, residMonths(오늘까지), living(bool), houses, acqAdj, adjAt(date)=>bool,
   *      tempTwo }, opt: { today, months, growth(연 %) }
   */
  function scenario(h, date, opt) {
    const yrs = Math.max(0, fullMonths(opt.today, date)) / 12;
    const price = Math.round(h.price * Math.pow(1 + (opt.growth || 0) / 100, yrs) / 10000) * 10000;
    const resid = (h.residMonths || 0) + (h.living ? fullMonths(opt.today, date) : 0);
    return calcCGT({ acqDate: h.acqDate, acqPrice: h.acqPrice, saleDate: date, salePrice: price, expenses: h.expenses,
      residMonths: resid, houses: h.houses, acqAdj: h.acqAdj, saleAdj: h.adjAt(date), tempTwo: h.tempTwo, law: opt.law, fileAfter2027: h.fileAfter2027 });
  }
  function timeline(h, opt) {
    const months = opt.months || 60, points = [];
    for (let m = 0; m <= months; m++) {
      const d = addMonths(opt.today, m), r = scenario(h, d, opt);
      points.push({ m, date: d, total: r.total, r });
    }
    const end = addMonths(opt.today, months);
    // 세금이 바뀌는 정확한 날(응당일)을 찾는다
    const cands = new Set();
    for (let n = 1; n <= 16; n++) cands.add(addYears(h.acqDate, n));
    if (h.living) for (let k = 1; k <= 11; k++) { const need = k * 12 - (h.residMonths || 0); if (need > 0) cands.add(addMonths(opt.today, need)); }
    CGT_RULES.forEach(r => { if (r.from > '0000-01-01') cands.add(r.from); if (r.to) cands.add(addDays(r.to, 1)); });   // 세법 바뀌는 날(규칙표)
    if (h.tempTwo && h.tempTwo.newAcqDate) { const t = tempTwoDeadline(h.acqDate, h.tempTwo.oldAdjAtNewAcq, h.tempTwo.newAcqDate, h.tempTwo.newAdj); cands.add(addDays(t.end, 1)); }
    const events = [];
    [...cands].filter(d => d > opt.today && d <= end).sort().forEach(d => {
      const before = scenario(h, addDays(d, -1), opt), after = scenario(h, d, opt);
      const label = describeChange(before, after, h);
      if (label) events.push({ date: d, label, before: before.total, after: after.total, good: after.total <= before.total });
    });
    let best = points[0];
    points.forEach(p => { if (p.total < best.total) best = p; });
    events.forEach(e => { if (e.after < best.total) best = { m: fullMonths(opt.today, e.date), date: e.date, total: e.after, r: scenario(h, e.date, opt) }; });
    return { points, events, best, now: points[0] };
  }
  function describeChange(a, b, h) {
    const out = [];
    if (a.exemptOK !== b.exemptOK) out.push(b.exemptOK ? '1세대1주택 비과세 요건 충족' : (h.tempTwo ? '일시적 2주택 처분 기한 지남 (비과세 불가)' : '비과세 요건 상실'));
    if (a.kind !== b.kind) out.push(b.kind === 'short60' ? '보유 1년: 단기세율 70% → 60%' : b.kind === 'basic' ? '보유 2년: 단기세율 끝, 기본세율 적용' : '');
    const nr = (b.rules || []).filter(id => (a.rules || []).indexOf(id) < 0 && id !== 'now'), st = nr.length ? RULE_STATUS[(CGT_RULES.find(r => r.id === nr[0]) || {}).status] : '';
    if (nr.length && a.total !== b.total) out.push('세법 개편 적용(' + st + ')' + (b.total > a.total ? ': 세금 늘어남' : ''));
    if (a.ltdRate !== b.ltdRate && b.ltdRate > 0) out.push((b.ltdName || '장기보유특별공제') + ' ' + Math.round(a.ltdRate * 100) + '% → ' + Math.round(b.ltdRate * 100) + '%');
    if (b.ltdCapped && !a.ltdCapped) out.push('공제 한도 ' + man(b.ltdCap));
    else if (b.ltdCapped && a.ltdCap !== b.ltdCap) out.push('공제 한도 ' + man(a.ltdCap) + ' → ' + man(b.ltdCap));
    if (!out.length && a.total !== b.total && Math.abs(a.total - b.total) > 100000) out.push('세액 변동');
    return out.filter(Boolean).join(' · ');
  }

  /* ---------- '늦게 팔면 세금이 줄어요' 안내의 세법 개편 점검 (엔진 #166) ----------
     같은 집을 '지금 법이 그대로 간다면(current)'과 '개편안대로(reform)' 두 번 계산해, 기다리라는 안내가 개편 때문에 틀릴 수 있으면
     그 문장을 먼저 내보내요. 국회 통과·확정 전(status 'bill')이면 두 결과를 나란히, 확정이면 바뀐 법(auto)을 기본으로 하고 지금 법은 비교용.
     반환: { status, statusText, pending, main(timeline), cur, ref, lead(먼저 말할 문장|''), head, upLine, dueWarn, rows[[날짜, 지금 법, 개편 후]], touches } */
  const koD = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? (+m[1]) + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일' : ''; };
  function lawAdvice(h, opt, fmt) {
    fmt = fmt || man;
    const o = law => Object.assign({}, opt, { law });
    const pending = REFORM.status === 'bill', statusText = RULE_STATUS[REFORM.status];
    const cur = timeline(h, o('current')), ref = timeline(h, o('reform')), main = pending ? cur : timeline(h, o('auto'));
    const touches = ref.points.some(p => p.r.total !== cur.points[p.m].r.total) || ref.events.some(e => /세법 개편/.test(e.label));
    const now = main.now.total, at = (law, d) => scenario(h, d, o(law)).total;
    const tag = pending ? ' — 국회 처리 결과를 확인 중이에요' : ' — ' + koD0(REFORM.passedOn) + ' 국회를 통과했고 ' + (REFORM.promulgated ? (REFORM.promulgatedOn ? koD0(REFORM.promulgatedOn) + ' ' : '') + '공포됐어요' : '공포 전이에요');
    const upEv = (pending ? ref : main).events.find(e => /세법 개편/.test(e.label) && e.after > e.before);
    const yr = upEv ? upEv.date.slice(0, 4) : '2028';
    let lead = '';
    // 지금 법이 '기다리면 준다'고 하는 날에 개편 후 세금이 오늘보다 많거나 덜 줄어들면 그것부터
    if (touches && cur.best.total < cur.now.total) {
      const d = cur.best.date, after = at(pending ? 'reform' : 'auto', d), save = cur.now.total - cur.best.total;
      const was = pending ? '(현행 법이 그대로면 ' + fmt(save) + ' 줄어요)' : '(예전 법이면 ' + fmt(save) + ' 줄어드는 날이었어요)';
      if (after > now) lead = (pending ? '정부 개편안대로 ' + yr + '년부터 공제가 바뀌면 ' : '바뀐 세법으로 ' + yr + '년부터 공제가 줄어 ') + koD(d) + '에 팔 때 오늘보다 오히려 세금이 ' + fmt(after - now) + (pending ? ' 늘 수 있어요' : ' 늘어요') + was + tag;
      else if (after > cur.best.total + 100000) lead = (pending ? '정부 개편안대로 바뀌면 ' : '바뀐 세법으로 ') + koD(d) + '에 팔 때 줄어드는 세금이 ' + fmt(save) + '이 아니라 ' + fmt(now - after) + (pending ? '일 수 있어요' : '이에요') + tag;
    }
    const best = main.best;
    const head = best.total < now ? koD(best.date) + '부터 팔면 오늘보다 세금이 ' + fmt(now - best.total) + ' 줄어요' + (pending && touches ? '(지금 법 기준)' : '')
      : '지금 조건이면 오늘 팔아도 5년 안 다른 날보다 세금이 늘지 않아요';
    const upLine = touches && upEv ? koD(upEv.date) + '부터는 ' + (pending ? '정부 개편안대로 바뀌면 ' : '바뀐 세법으로 ') + '세금이 ' + fmt(upEv.after - upEv.before) + (pending ? ' 늘 수 있어요' : ' 늘어요') + tag : '';
    const dueWarn = !touches ? '' : pending ? '정부 세법 개편안이 국회를 통과하면 이 날 세금이 달라질 수 있어요(국회 처리 확인 중). 팔기 전에 세무 전문가와 꼭 확인해 주세요.'
      : PASSED_PH + ' 세법 개편까지 넣어 계산한 날이에요. 팔기 전에 ' + (REFORM.promulgated ? '' : '공포된 법률과 ') + '세무 전문가에게 꼭 확인해 주세요.';
    const dates = [opt.today].concat(['2027-12-31', '2028-01-01', '2029-01-01'].filter(d => d > opt.today && d <= main.points[main.points.length - 1].date), best.date !== opt.today ? [best.date] : [], cur.best.date !== opt.today ? [cur.best.date] : []);
    const rows = [...new Set(dates)].sort().map(d => [d, at('current', d), at(pending ? 'reform' : 'auto', d)]);
    return { status: REFORM.status, statusText, pending, main, cur, ref, lead, head, upLine, dueWarn, rows, touches };
  }

  /* ---------- 다주택 매도 순서 비교 ---------- */
  function permutations(arr) {
    if (arr.length <= 1) return [arr.slice()];
    const out = [];
    arr.forEach((x, i) => permutations(arr.slice(0, i).concat(arr.slice(i + 1))).forEach(p => out.push([x].concat(p))));
    return out;
  }
  /** 같은 해 여러 건: 기본공제 1회(먼저 판 자산부터), 비교과세(제104조 제5항) */
  function combineYear(items) {
    // 공제 한도는 인별 연간 한도도 있어요(2028년 양도분부터): 같은 해 공제 합계가 한도를 넘으면 뒤에 판 집 공제를 줄여요
    const cap = items.reduce((m, it) => Math.max(m, it.r.ltdCap || 0), 0);
    if (cap) { let left = cap; items.forEach(it => { if (!(it.r.ltd > 0)) return; const use = Math.min(it.r.ltd, left); if (use < it.r.ltd) { it.r = Object.assign({}, it.r, { income: it.r.income + (it.r.ltd - use), ltd: use, ltdYearCapped: true }); } left -= use; }); }
    const taxedItems = items.filter(it => it.r.income > 0);
    /* 기본공제: 연 250만 원은 먼저 판 것부터 한 번, 250만 원 넘는 부분(2027~ 장기거주주택)은 그 집 양도소득에서만(제103조 제1항 단서) */
    let dedLeft = BASIC_DED;
    taxedItems.forEach(it => { const ext = Math.min(it.r.basicLong || 0, it.r.income), d = Math.min(dedLeft, it.r.income - ext); dedLeft -= d; it.base = it.r.income - ext - d; it.tax = won(taxBy(it.r.kind, it.r.heavy, it.base)); });
    items.filter(it => !(it.r.income > 0)).forEach(it => { it.base = 0; it.tax = 0; });
    const sum = taxedItems.reduce((s, it) => s + it.tax, 0);
    let yearTax = sum, compared = false;
    if (taxedItems.length >= 2) {
      const all = won(basicTax(taxedItems.reduce((s, it) => s + it.base, 0), 0));
      if (all > sum) { yearTax = all; compared = true; }
    }
    return { tax: yearTax, local: won(yearTax * 0.1), compared };
  }
  /**
   * houses: [{ id, name, acqDate, acqPrice, price, expenses, residMonths, living, acqAdj, adjAt(date) }]
   * opt: { today, start, interval(개월), growth }
   */
  function compareOrders(houses, opt) {
    const results = permutations(houses.map((_, i) => i)).map(order => {
      const sales = order.map((idx, i) => {
        const h = houses[idx], date = addMonths(opt.start, i * (opt.interval || 0));
        const remain = order.slice(i).map(j => houses[j]);
        let tempTwo = null;
        if (remain.length === 2) {
          const other = remain[1];
          if (other.acqDate > h.acqDate) tempTwo = { newAcqDate: other.acqDate, newAdj: other.adjAt(other.acqDate) === true, oldAdjAtNewAcq: h.adjAt(other.acqDate) === true };
        }
        const r = scenario(Object.assign({}, h, { houses: remain.length >= 3 ? 3 : remain.length, tempTwo }), date, opt);
        return { idx, name: h.name, date, r, remain: remain.length };
      });
      const byYear = {};
      sales.forEach(s => { (byYear[s.date.slice(0, 4)] = byYear[s.date.slice(0, 4)] || []).push(s); });
      let total = 0, compared = false;
      Object.values(byYear).forEach(list => { const y = combineYear(list); total += y.tax + y.local; compared = compared || y.compared; });
      return { order, sales, total, compared };
    });
    results.sort((a, b) => a.total - b.total);
    const best = results[0], worst = results[results.length - 1];
    return { results, best, worst, reason: explainBest(best, worst) };
  }
  function explainBest(best, worst) {
    const name = s => s.name;
    const seq = r => r.sales.map(name).join(' → ');
    const lines = [];
    lines.push('세금이 가장 적은 순서는 ' + seq(best) + '입니다' + (worst.total > best.total ? ' (가장 많은 순서 ' + seq(worst) + '보다 ' + man(worst.total - best.total) + ' 적음).' : '. 어떤 순서로 팔아도 총 세금이 같습니다.'));
    const last = best.sales[best.sales.length - 1];
    if (last.r.exempt === 'full') lines.push('마지막에 남는 ' + last.name + '가 1세대1주택 비과세(양도가 12억 원 이하)를 받습니다.');
    else if (last.r.exempt === 'partial') lines.push('마지막에 남는 ' + last.name + '는 12억 원 초과분만 과세되고 장기보유특별공제 ' + Math.round(last.r.ltdRate * 100) + '%를 받습니다.');
    const tt = best.sales.find(s => s.r.tempTwo && s.r.exemptOK && s.remain === 2);
    if (tt) lines.push(tt.name + '는 일시적 2주택 특례로 비과세 판정을 받습니다.');
    const hb = best.sales.filter(s => s.r.heavy > 0).length, hw = worst.sales.filter(s => s.r.heavy > 0).length;
    if (hb < hw) lines.push('다주택 중과(+20·30%p)가 붙는 매도가 ' + hb + '건으로, 가장 불리한 순서(' + hw + '건)보다 적습니다.');
    else if (hb > 0) lines.push('중과가 붙는 매도(' + best.sales.filter(s => s.r.heavy > 0).map(name).join(', ') + ')는 양도차익이 작은 집이 먼저 나가도록 배치됐습니다.');
    if (best.compared) lines.push('같은 해에 두 채 이상 팔면 합산 비교과세(소득세법 제104조 제5항)로 세금이 늘 수 있어, 매도 간격을 해를 넘기게 잡으면 더 줄어들 수 있습니다.');
    return lines;
  }

  /* ---------- 취득세 ----------
     [생애최초 주택 구입 감면] 지방세특례제한법 제36조의3 (2025.12.31 개정, 2026.1.1 시행 — 적용기한 2028.12.31까지) — 확인 2026-11-21
     - 대상: 취득일 현재 본인·배우자가 주택을 소유한 적 없는 성년 국민이 거주 목적으로 유상거래(부담부증여 제외)로 취득하는
         취득당시가액 12억 원 이하 주택. 세대가 다주택이어도 본인·배우자가 생애최초면 중과세율 대신 1~3% 세율(같은 조 제1항).
     - 한도: 산출세액이 한도 이하면 면제, 넘으면 한도만큼 공제.
         300만 원 — 아파트를 뺀 공동주택·도시형 생활주택·호수별 전용면적이 적힌 다가구주택으로서 전용 60㎡ 이하·취득가액 6억 원
                    (수도권 밖 3억 원) 이하인 '소형주택', 그리고 인구감소지역 주택(2026.1.1 이후 취득분)
         200만 원 — 그 밖의 주택(아파트 포함)
       출처 대조: 국세청·행정안전부 「2026 주택과 세금」 22·52·53·54쪽, 서울시 「2026 알기 쉬운 지방세」 78·79쪽 본문과 93쪽 감면표,
         금천구청 생애최초 감면 안내(2025.12.31 개정 반영), korea.legal 조문(2025.12.31 개정 표시). 서울시 책자 80쪽 요약표는
         한도가 거꾸로(소형 200만/그 외 300만)·기한 2027.12.31로 적혀 있어 오기로 판단.
     - 추징(같은 조 제4항, 2025.12.31 개정): 취득일(임대인 지위를 승계했고 남은 임대차기간이 1년 이내면 그 임대차 만료일)부터
         3년 안에 매각·증여(배우자에게 지분 이전 제외)하거나 다른 용도(임대 포함)로 쓰면 감면세액 추징.
         개정 전의 '3개월 안 상시거주 시작·3개월 안 추가 주택 취득' 요건은 삭제(금천구청 안내·「주택과 세금」 54쪽).
     - 지방교육세: 감면 전 취득세 기준으로 계산(보수적). 지방세법 제151조 제1항 제1호 다목(감면율만큼 교육세도 감면)을
         한도형 감면에 어떻게 적용하는지 공식 계산 사례를 찾지 못해, 줄어들 수 있는 최대액을 notes로 안내.
     - 농어촌특별세: 85㎡ 이하(국민주택)는 비과세, 85㎡ 초과는 표준세율 2% 기준 0.2%에 더해 감면세액의 20%
         (농어촌특별세법 제5조 제1항 제1호, 「주택과 세금」 58쪽).
     [일시적 2주택 처분기한] 지방세법 시행령 제28조의5 제1항(대통령령 제36736호, 2026.9.30 개정, 2026.10.1 시행): 원칙 3년,
         종전·신규 주택이 모두 조정대상지역이면 2년(국가법령정보센터 조문, 매일신문 2026.10.10 — 2026.8.26 이전 계약분은 3년). */
  const FIRST_MAX = 12 * EOK, FIRST_CAP = 2000000, FIRST_CAP_SMALL = 3000000, FIRST_TO = '2028-12-31';
  /** a: { price, houses(취득 후 주택 수 1~4), adj(취득 주택이 조정대상지역), temp(일시적 2주택), over85(전용 85㎡ 초과),
   *       first(생애최초: 본인·배우자 모두 주택을 가진 적 없음), firstSmall(300만 한도 주택: 소형주택 또는 인구감소지역) } */
  function acqTax(a) {
    const P = a.price, n = Math.min(4, Math.max(1, a.houses || 1));
    let rate, heavy = false, why;
    const notes = [];
    const normal = () => {
      if (P <= 6 * EOK) return 0.01;
      if (P <= 9 * EOK) return Math.round(((P * 2 / (3 * EOK)) - 3) / 100 * 10000) / 10000; // 소수점 넷째 자리까지(다섯째 반올림)
      return 0.03;
    };
    const first = !!a.first && P <= FIRST_MAX;
    if (a.first && !first) notes.push('취득가액이 12억 원을 넘어 생애최초 감면을 받을 수 없어요(지방세특례제한법 제36조의3 제1항).');
    if (first) { rate = normal(); why = '생애최초 주택 구입(본인·배우자 무주택)이라 1주택 유상거래 세율' + (n > 1 ? ' — 세대가 다주택이어도 중과하지 않아요' : ''); }
    else if (n === 1) { rate = normal(); why = '1주택 유상거래 세율(6억 이하 1%, 6억~9억 구간 비례, 9억 초과 3%)'; }
    else if (n === 2 && (!a.adj || a.temp)) { rate = normal(); why = a.adj ? '일시적 2주택(종전 주택을 기한 안에 처분하는 조건 — 지방세법 시행령 제28조의5: 종전·새 집 모두 조정대상지역이면 2년, 아니면 3년. 기한 안에 못 팔면 8% 중과로 추징)이라 1주택 세율' : '비조정대상지역 2주택은 1주택과 같은 세율'; }
    else if (n === 2) { rate = 0.08; heavy = true; why = '조정대상지역 2주택 중과 8%'; }
    else if (n === 3) { rate = a.adj ? 0.12 : 0.08; heavy = true; why = a.adj ? '조정대상지역 3주택 중과 12%' : '비조정대상지역 3주택 중과 8%'; }
    else { rate = 0.12; heavy = true; why = '4주택 이상 중과 12%'; }
    const acq = won(P * rate);
    const eduRate = heavy ? 0.004 : Math.round(rate * 0.1 * 1e6) / 1e6; // 중과 시 (4%-2%)×20%=0.4%, 유상거래 특례는 세율×1/2×20%
    const edu = won(P * eduRate);
    const farmRate = a.over85 ? (heavy ? (rate === 0.12 ? 0.01 : 0.006) : 0.002) : 0;
    let farm = won(P * farmRate);
    let relief = 0, reliefCap = 0, reliefFarm = 0;
    if (first) {
      reliefCap = a.firstSmall ? FIRST_CAP_SMALL : FIRST_CAP;
      relief = Math.min(acq, reliefCap);
      if (a.over85) { reliefFarm = won(relief * 0.2); farm += reliefFarm; }
      notes.push('생애최초 감면: 취득세 ' + man(acq) + (acq <= reliefCap ? '이 한도(' + man(reliefCap) + ') 이하라 전액 면제' : '에서 한도 ' + man(reliefCap) + ' 공제') + ' (지방세특례제한법 제36조의3, ' + FIRST_TO.slice(0, 4) + '년 말까지 취득분).');
      notes.push('취득일부터 3년 안에 팔거나 증여(배우자에게 지분 이전 제외)하거나 임대 등 다른 용도로 쓰면 감면받은 세금을 다시 내요(같은 조 제4항). 세입자가 있는 집을 사서 남은 계약기간이 1년 이내면 그 계약이 끝난 날부터 3년이에요.');
      if (edu > 0 && relief > 0) notes.push('지방교육세는 감면 전 취득세 기준으로 넣었어요. 구청이 취득세 감면 비율만큼 지방교육세도 줄여 주면(지방세법 제151조 제1항 제1호 다목) 최대 ' + man(won(edu * relief / acq)) + ' 적어질 수 있어요.');
      if (reliefFarm) notes.push('전용 85㎡ 초과라 감면받은 취득세의 20%(' + man(reliefFarm) + ')를 농어촌특별세로 내요(농어촌특별세법 제5조 제1항 제1호).');
    }
    return { rate, acq, relief, reliefCap, reliefFarm, eduRate, edu, farmRate, farm, total: acq - relief + edu + farm, heavy, why, first, notes };
  }
  /** 매수 화면(내 집 마련 계산기·리포트·프리미엄 리포트)용 — 보유 상태 4가지를 acqTax 입력으로 바꿔 같은 엔진으로 계산
   *  o: { own: 'none'(무주택) | 'first'(생애최초) | 'one'(1주택·처분조건, 일시적 2주택) | 'multi'(2주택 이상 보유 → 3주택째), regulated(조정대상지역), large(85㎡ 초과) } */
  function buyerAcqTax(price, o) {
    o = o || {};
    const own = o.own || 'none', adj = !!o.regulated, over85 = !!o.large;
    if (own === 'first') return acqTax({ price, houses: 1, first: true, over85 });
    if (own === 'one') return acqTax({ price, houses: 2, adj, temp: true, over85 });
    if (own === 'multi') return acqTax({ price, houses: 3, adj, over85 });
    return acqTax({ price, houses: 1, over85 });
  }

  /* ---------- 산 날 기준 1주택 유상취득 세율(갈아타기 '필요경비 자동 추정' — 정확성 검증 12/10) ----------
     지방세법 제11조 제1항 제8호: 2020.1.1 이후 취득분 6억~9억 구간 산식(acqTax 그대로), 2014.1.1~2019.12.31 취득분 6억 이하 1%·9억 이하 2%·초과 3%
     (법률 제12153호, 2014.1.1 시행 — 2013.12.26 개정), 지방교육세 세율의 10%. 2013년 이전은 한시 감면이 자주 바뀌어 2014년 세율로 추정(approx).
     85㎡ 초과 농어촌특별세는 면적을 몰라 넣지 않음(추정값). */
  function acqTaxHouseAt(price, date) {
    if (!date || date >= '2020-01-01') return Object.assign(acqTax({ price, houses: 1 }), { basis: '2020년 이후 취득 세율(6억~9억 구간 비례)', approx: false });
    const rate = price <= 6 * EOK ? 0.01 : price <= 9 * EOK ? 0.02 : 0.03, acq = won(price * rate), edu = won(price * rate * 0.1);
    return { rate, acq, edu, farm: 0, relief: 0, total: acq + edu, heavy: false, approx: date < '2014-01-01',
      basis: date < '2014-01-01' ? '2013년 이전 취득분은 당시 한시 감면이 자주 바뀌어 2014~2019년 세율(1·2·3%)로 추정' : '2014~2019년 취득 세율(6억 이하 1%·9억 이하 2%·초과 3%)' };
  }

  /* ---------- 부동산 종류별 공용 함수 (대표 2026-12-10 22:27 '아파트·빌라·상가·단독주택·건물·토지 모든 경우') ----------
     화면(세금 계산기·길잡이 계산 카드)과 내 비서 도구(assets/assistant-tools.js)가 종류만 넘겨 같은 결과를 받게 한 곳에 모음.
     정답 대조: tools/accuracy-audit-test.js(독립 정답 계산기 tools/accuracy-oracle.js와 수천 가지 경우 원 단위 비교).
     [취득세 — 주택 외] 지방세법 제11조 제1항 제7호 나목(유상거래 주택 외 4%)·가목(농지 3%), 제151조 제1항 제1호(지방교육세 (세율 − 2%) × 20%),
       농어촌특별세법 제5조 제1항 제6호(표준세율 2%로 계산한 취득세의 10% = 0.2%) → 상가·건물·토지·오피스텔 4.6%, 농지 3.4%.
       오피스텔은 건축법상 업무시설이라 주거용으로 써도 취득할 때는 4%(주택 수 산정에는 주거용이면 들어감 — 지방세법 시행령 제28조의4).
     [취득세 — 법인 주택] 지방세법 제13조의2 제1항 제1호 — 법인이 주택을 사면 주택 수와 관계없이 12%(지방교육세 0.4%, 85㎡ 초과 농특세 1.0%).
       공시가격 1억 원 이하 주택 등 중과 제외(시행령 제28조의2)는 SCOPE 안내. */
  const HOUSE_KINDS = { house: '주택', apt: '아파트', villa: '빌라(연립·다세대)', yeonrip: '연립주택', dasedae: '다세대주택', dandok: '단독주택', dagagu: '다가구주택' };
  const OTHER_KINDS = { offi: '오피스텔', comm: '상가', building: '건물(꼬마빌딩 등)', land: '토지', farmland: '농지' };
  const kindName = k => HOUSE_KINDS[k] || OTHER_KINDS[k] || '주택';
  const isHouseKind = k => !k || !!HOUSE_KINDS[k];
  /** o: { kind, price, houses, adj, temp, over85, first, firstSmall, corp(법인) } → acqTax 와 같은 모양 + kind·kindName */
  function acqTaxKind(o) {
    const kind = o.kind || 'house', P = o.price, notes = [];
    if (isHouseKind(kind) && !o.corp) {
      const r = acqTax(o);
      if (kind === 'dagagu') r.notes = (r.notes || []).concat(['다가구주택은 여러 가구가 살아도 한 채(단독주택)로 봐서 주택 세율(1~3%)을 적용해요. 호수별로 따로 등기된 다세대주택과 달라요.']);
      return Object.assign(r, { kind, kindName: kindName(kind) });
    }
    if (isHouseKind(kind)) {   // 법인 주택
      const rate = 0.12, acq = won(P * rate), edu = won(P * 0.004), farmRate = o.over85 ? 0.01 : 0, farm = won(P * farmRate);
      notes.push('법인이 주택을 사면 주택 수·조정대상지역과 관계없이 12%예요(지방세법 제13조의2). 공시가격 1억 원 이하 주택(정비구역 등 제외) 같은 중과 제외는 구청 세무과에 확인해 주세요.');
      return { kind, kindName: kindName(kind), corp: true, rate, acq, relief: 0, reliefCap: 0, reliefFarm: 0, eduRate: 0.004, edu, farmRate, farm, total: acq + edu + farm, heavy: true,
        why: '법인 주택 취득 중과 12%', first: false, notes };
    }
    const rate = kind === 'farmland' ? 0.03 : 0.04, eduRate = Math.round((rate - 0.02) * 0.2 * 1e6) / 1e6, farmRate = 0.002;
    const acq = won(P * rate), edu = won(P * eduRate), farm = won(P * farmRate);
    if (kind === 'offi') notes.push('오피스텔은 주거용으로 써도 살 때는 주택 세율(1~3%)이 아니라 4%예요. 다만 주거용으로 쓰면 그 뒤 다른 집을 살 때·팔 때 주택 수에 들어가요(2020.8.12 이후 취득분).');
    if (kind === 'farmland') notes.push('2년 이상 직접 농사지은 사람(자경농민)이 사면 1.5%(+지방교육세 0.1%, 농특세 없음)로 줄어요(지방세법 제11조 제1항 제7호 가목, 지방세특례제한법 제6조). 농지취득자격증명이 필요해요.');
    if (kind === 'comm' || kind === 'building') notes.push('건물분 부가가치세(사업자 간 거래)·중개보수는 따로예요. 과밀억제권역 안 법인 본점용·신설 법인 등 중과(지방세법 제13조), 사치성 재산(골프장·고급오락장 등) 중과는 넣지 않았어요.');
    if (kind === 'land') notes.push('농지(전·답·과수원)는 3.4%예요. 토지거래허가구역이면 허가를 받아야 사요.');
    return { kind, kindName: kindName(kind), rate, acq, relief: 0, reliefCap: 0, reliefFarm: 0, eduRate, edu, farmRate, farm, total: acq + edu + farm, heavy: false,
      why: kindName(kind) + '(주택 아님) 유상취득 ' + (rate * 100) + '% — 지방세법 제11조 제1항 제7호' + (kind === 'farmland' ? ' 가목(농지)' : ' 나목'), first: false, notes };
  }

  /* [양도세 — 토지·건물(상가·업무용 오피스텔·꼬마빌딩)] 소득세법 제104조 제1항 제1호(기본세율)·제2호(보유 1년 이상 2년 미만 40%)·제3호(1년 미만 50%)·
       제8호(비사업용 토지 기본세율 + 10%p, 단기세율과 비교해 큰 세액 — 같은 항 단서), 제95조 제2항 표1(보유 3년 이상 연 2%, 15년 이상 30% — 비사업용 토지도 적용),
       제103조(기본공제 250만, 토지·건물 그룹 연 1회), 지방세법 제103조의3(지방소득세 10%). 1세대1주택 비과세·주택 중과·장기거주 공제 개편은 주택에만.
       o: { kind, acqDate, saleDate, acqPrice, salePrice, expenses, nonBiz(비사업용 토지), noBasicDed } */
  function cgtNonHouse(o) {
    if (isHouseKind(o.kind)) return calcCGT(o);
    const R = { kind: o.kind, kindName: kindName(o.kind), reasons: [], notes: [], exempt: 'none', heavy: 0 };
    const gain = o.salePrice - o.acqPrice - (o.expenses || 0), holdY = fullYears(o.acqDate, o.saleDate);
    Object.assign(R, { gain, holdY });
    if (gain <= 0) { R.reasons.push('양도차익이 없어 낼 세금이 없습니다.'); return Object.assign(R, { ltdRate: 0, ltd: 0, income: 0, base: 0, tax: 0, local: 0, total: 0, kindRate: '-' }); }
    const nonBiz = !!o.nonBiz && (o.kind === 'land' || o.kind === 'farmland');
    R.ltdRate = holdY >= 3 ? Math.round(Math.min(holdY, 15) * 0.02 * 100) / 100 : 0;
    R.reasons.push(holdY >= 3 ? '장기보유특별공제 표1: 보유 ' + holdY + '년 ' + Math.round(R.ltdRate * 100) + '%' + (nonBiz ? '(비사업용 토지도 받아요)' : '') + '.' : '보유 3년 미만이라 장기보유특별공제가 없습니다.');
    const ltd = won(gain * R.ltdRate), income = gain - ltd, base = Math.max(0, income - (o.noBasicDed ? 0 : BASIC_DED));
    const add = nonBiz ? 0.10 : 0, general = basicTax(base, add);
    let tax, kindRate;
    if (holdY < 1) { tax = Math.max(base * 0.5, nonBiz ? general : 0); kindRate = '50%' + (nonBiz ? ' 또는 기본세율+10%p' : ''); R.reasons.push('보유 1년 미만 토지·건물이라 50% 단일세율' + (nonBiz ? '과 비사업용 토지 세율 중 큰 세액' : '') + '(소득세법 제104조 제1항 제3호).'); }
    else if (holdY < 2) { tax = Math.max(base * 0.4, nonBiz ? general : 0); kindRate = '40%' + (nonBiz ? ' 또는 기본세율+10%p' : ''); R.reasons.push('보유 1년 이상 2년 미만이라 40% 단일세율' + (nonBiz ? '과 비사업용 토지 세율 중 큰 세액' : '') + '(같은 항 제2호).'); }
    else { tax = general; kindRate = Math.round(bracketRate(base) * 100) + '%' + (nonBiz ? ' + 10%p' : ''); R.reasons.push(nonBiz ? '비사업용 토지라 기본세율에 10%p를 더합니다(같은 항 제8호).' : '보유 2년 이상이라 기본세율(6~45%)을 적용합니다.'); }
    tax = won(tax);
    if (!nonBiz && (o.kind === 'land' || o.kind === 'farmland')) R.notes.push('농지·임야·나대지는 직접 농사짓거나 사업에 쓴 기간이 기준에 못 미치면 비사업용 토지로 10%p가 더해져요(소득세법 제104조의3). 해당 여부는 세무사 확인이 필요해요.');
    if (o.kind === 'offi') R.notes.push('오피스텔을 주거용으로 썼다면 주택으로 보고 1세대1주택 비과세·주택 수 판정을 따로 해야 해요(실제 사용 기준).');
    if (o.kind === 'comm' || o.kind === 'building') R.notes.push('사업자가 파는 건물분에는 부가가치세가 따로 붙고(포괄양수도 제외), 감가상각비로 경비 처리한 금액은 취득가액에서 빠져요(소득세법 제97조 제3항).');
    const local = won(tax * 0.1);
    return Object.assign(R, { ltd, income, base, tax, local, total: tax + local, kindRate, rateText: kindRate });
  }

  /* [재산세 — 상가·건물·토지] 지방세법 제110조 제1항·시행령 제109조(토지·건축물 공정시장가액비율 70%), 제111조 제1항 제1호(토지: 종합합산 0.2·0.3·0.5%,
       별도합산 0.2·0.3·0.4%)·제2호 다목(그 밖의 건축물 0.25%), 제112조(도시지역분 0.14%), 제151조 제1항 제6호(지방교육세 20%).
       o: { bldg(건축물 시가표준액), land(토지 공시지가 × 면적 합계), landKind: 'sep'(상가·빌딩 부속토지 = 별도합산) | 'gen'(나대지·잡종지 = 종합합산) } */
  const PT_LAND_SEP = [[2e8, 0.002, 0], [10e8, 0.003, 200000], [Infinity, 0.004, 1200000]];
  const PT_LAND_GEN = [[5e7, 0.002, 0], [1e8, 0.003, 50000], [Infinity, 0.005, 250000]];
  function propTaxNonHouse(o) {
    const bBase = won((o.bldg || 0) * 0.7), lBase = won((o.land || 0) * 0.7);
    const bTax = ten(bBase * 0.0025), lTax = ten(progressive(lBase, o.landKind === 'gen' ? PT_LAND_GEN : PT_LAND_SEP));
    const urban = ten((bBase + lBase) * 0.0014), edu = ten((bTax + lTax) * 0.2), total = bTax + lTax + urban + edu;
    return { bBase, lBase, bTax, lTax, urban, edu, total, notes: ['건물은 건축물 시가표준액(구청 고시), 땅은 개별공시지가 × 면적으로 계산해요. 공정시장가액비율 70%.', '고급오락장·골프장(4%)·공장(과밀억제권역 신·증설 1.25%)과 분리과세 토지(0.07~4%)는 넣지 않았어요.'] };
  }
  /* [종부세 — 토지] 종합부동산세법 제13조·제14조, 시행령 제2조의4(공정시장가액비율 100%): 종합합산(나대지 등) 공시 합계 5억 초과분 1%(15억 이하)·2%(45억 이하)·3%,
       별도합산(상가·빌딩 부속토지) 80억 초과분 0.5%(200억 이하)·0.6%(400억 이하)·0.7%. 재산세 중복분 공제 전 산출세액이라 실제 납부액은 이보다 적어요. */
  const CPT_LAND_GEN = [[15e8, 0.01, 0], [45e8, 0.02, 15000000], [Infinity, 0.03, 60000000]];
  const CPT_LAND_SEP = [[200e8, 0.005, 0], [400e8, 0.006, 20000000], [Infinity, 0.007, 60000000]];
  function compTaxLand(o) {
    const gen = o.landKind === 'gen', base = Math.max(0, won((o.land || 0) - (gen ? 5 * EOK : 80 * EOK)));
    const calc = won(progressive(base, gen ? CPT_LAND_GEN : CPT_LAND_SEP));
    return { base, calc, upper: true, notes: ['재산세로 낸 세금 중 겹치는 부분을 빼기 전 금액이라 실제 종부세는 이보다 적어요(종합부동산세법 제14조 제3항·제6항).'] };
  }

  /* ---------- 재산세 (주택) ----------
     기준: 2026년 과세분(과세기준일 2026.6.1) 시행 법령, 확인일 2026-11-18
     - 과세표준: 지방세법 제110조 제1항 = 시가표준액(공시가격) × 공정시장가액비율.
         공정시장가액비율: 지방세법 시행령 제109조 — 주택 60%, 1세대1주택(가격 무관) 공시 3억 이하 43%, 6억 이하 44%, 6억 초과 45%.
         2026년분 1주택 비율은 2025년과 같게 유지(행정안전부 2026.4.21 입법예고, 2026.6.1 시행 — 파이낸셜뉴스 2026.4.21, 삼일PwC 2026.5).
     - 과세표준상한제: 지방세법 제110조 제3항(2024.1.1 시행), 시행령 제109조의2 — 상한액 = 직전 연도 과세표준 상당액
         (직전 연도 공시가격 × 올해 공정시장가액비율) + 올해 공시가격 기준 과세표준 × 상한율 5%.
     - 세율: 지방세법 제111조 제1항 제3호 나목 — 6천만 이하 0.1%, 1.5억 이하 6만+0.15%, 3억 이하 19.5만+0.25%, 초과 57만+0.4%.
     - 1세대1주택 특례세율: 지방세법 제111조의2 — 공시가격 9억 이하, 표준세율보다 0.05%p 낮음(0.05/0.1/0.2/0.35%).
         현행 적용기한 2026년 과세분까지. 2029년까지 3년 연장안은 2026.8.26 지방세제 개편안(입법예고, 국회 제출 예정)이라 미반영.
     - 세부담상한: 지방세법 제122조 — 주택은 공시 3억 이하 105%, 6억 이하 110%, 초과 130%. 과세표준상한제 도입 후 2028년까지
         함께 적용(둘 중 적은 세액) — 법무법인 세종(Shin & Kim) 뉴스레터 2024 vol.220 해설 기준(부칙 원문은 확인 필요). 직전 연도 세액은 사용자가 넣은 값으로 근사.
     - 도시지역분: 지방세법 제112조 제1항 제2호 — 과세표준 × 0.14% (도시계획구역 안 주택, 대부분 도시 아파트 해당).
     - 지방교육세: 지방세법 제151조 제1항 제6호 — 재산세액(도시지역분 제외)의 20%.
     - 납기: 지방세법 제115조 제1항 제3호 — 1/2은 7.16~7.31, 1/2은 9.16~9.30. 해당 연도 세액 20만 원 이하는 조례로 7월에 한꺼번에.
     - 지방세 10원 미만 버림(지방세기본법·국고금관리법 단수 처리). 지역자원시설세(소방분)는 건축물 시가표준액이 따로 필요해 미반영. */
  const PT_BRK = [[60000000, 0.001, 0], [150000000, 0.0015, 30000], [300000000, 0.0025, 180000], [Infinity, 0.004, 630000]];
  const PT_BRK_ONE = [[60000000, 0.0005, 0], [150000000, 0.001, 30000], [300000000, 0.002, 180000], [Infinity, 0.0035, 630000]];
  const ten = v => Math.floor(v / 10 + 1e-6) * 10;
  const progressive = (base, table) => { if (base <= 0) return 0; for (const [cap, r, d] of table) if (base <= cap) return base * r - d; return 0; };
  const ptRatio = (price, one) => !one ? 0.60 : price <= 3 * EOK ? 0.43 : price <= 6 * EOK ? 0.44 : 0.45;
  /** p: { price(올해 공시가격), one(1세대1주택), prevPrice(작년 공시가격, 선택), prevTax(작년 재산세 본세, 선택), urban(도시지역분, 기본 true) } */
  function propertyTax(p) {
    const R = { notes: [] };
    const ratio = ptRatio(p.price, p.one);
    const base0 = won(p.price * ratio);
    let base = base0, capBase = null;
    if (p.prevPrice > 0) {
      capBase = won(p.prevPrice * ratio + base0 * 0.05);
      if (capBase < base0) { base = capBase; R.notes.push('과세표준상한제: 작년 공시가격 기준 과세표준에 올해 과세표준의 5%를 더한 ' + man(capBase) + '이 상한이라 이 금액을 과세표준으로 씁니다.'); }
    }
    const special = !!p.one && p.price <= 9 * EOK;
    const table = special ? PT_BRK_ONE : PT_BRK;
    let tax = ten(progressive(base, table));
    const stdTax = ten(progressive(base, PT_BRK));
    let burdenRate = null;
    if (p.prevTax > 0) {
      burdenRate = p.price <= 3 * EOK ? 1.05 : p.price <= 6 * EOK ? 1.10 : 1.30;
      const lim = ten(p.prevTax * burdenRate);
      if (lim < tax) { R.notes.push('세부담상한: 작년 재산세의 ' + Math.round(burdenRate * 100) + '%(' + man(lim) + ')를 넘지 않게 줄였습니다.'); tax = lim; }
    }
    const urban = p.urban === false ? 0 : ten(base * 0.0014);
    const edu = ten(tax * 0.2);
    const total = tax + urban + edu;
    const lump = tax + urban <= 200000;
    const july = lump ? total : ten(total / 2), sept = total - july;
    return Object.assign(R, { ratio, base0, capBase, base, special, rate: special ? '특례세율' : '표준세율', tax, stdTax, burdenRate, urban, edu, total, july, sept, lump,
      marginal: (table.find(([cap]) => base <= cap) || table[3])[1] });
  }

  /* ---------- 소방분 지역자원시설세 (지방세법 제146조 제3항, 제147조) ----------
     재산세와 함께 고지. 과세표준은 '건축물 시가표준액'(아파트는 공동주택가격×비율이 아니라 지자체가 고시하는 건물분 가액)이라
     공시가격만으로는 알 수 없어 화면에는 아직 넣지 않음 — 과세표준을 아는 경우의 계산식만 둔다.
     세율(2026 서울시 「알기 쉬운 지방세」 56쪽 표와 같음): 600만 이하 0.04%, 1,300만 이하 2,400원+0.05%, 2,600만 이하 5,900원+0.06%,
     3,900만 이하 13,700원+0.08%, 6,400만 이하 24,100원+0.1%, 초과 49,100원+0.12%. 10원 미만 버림. */
  const FIRE_BRK = [[6e6, 0.0004, 0], [13e6, 0.0005, 600], [26e6, 0.0006, 1900], [39e6, 0.0008, 7100], [64e6, 0.0010, 14900], [Infinity, 0.0012, 27700]];
  function fireTax(base) { return ten(progressive(Math.max(0, base || 0), FIRE_BRK)); }

  /* ---------- 종합부동산세 (주택분) ----------
     기준: 2026년 과세분(과세기준일 2026.6.1, 납부 2026.12.1~12.15) 시행 법령, 확인일 2026-11-18
     - 과세표준: 종합부동산세법 제8조 제1항 — (공시가격 합계 − 공제액) × 공정시장가액비율 60%(시행령 제2조의4, 2023년~ 유지).
         공제액: 1세대1주택자 12억, 그 밖의 개인 9억, 법인 0 (2023.1.1 시행).
     - 세율: 같은 법 제9조 제1항(2023.1.1 시행) — 2주택 이하 3억 0.5% / 6억 0.7% / 12억 1.0% / 25억 1.3% / 50억 1.5% / 94억 2.0% / 초과 2.7%,
         3주택 이상 12억까지 같고 25억 2.0% / 50억 3.0% / 94억 4.0% / 초과 5.0%. 법인(제9조 제2항) 2주택 이하 2.7%, 3주택 이상 5.0% 단일.
     - 재산세 중복분 공제: 같은 법 제9조 제3항, 시행령 제4조의3 — 재산세 부과세액(도시지역분 제외) × [(공시합계 − 공제액) × 60% × 재산세 공정시장가액비율
         × 재산세 표준세율] ÷ 재산세 표준세율로 계산한 재산세 상당액. 분자의 표준세율은 과세기준 초과 부분에 해당하는 최고세율 0.4%로 계산(신고서 부표 작성요령).
         재산세 공정시장가액비율이 주택마다 다르면 공시가격 가중평균(국세청 유권해석) — 이 계산기에서는 1세대1주택 45%(6억 초과), 그 밖 60%.
         분모는 주택들의 재산세 과세표준을 합산해 표준세율(누진)로 한 번 계산한 금액(2026-11-20 책자 대조로 수정).
     - 1세대1주택 세액공제: 제9조 제6항(연령 만 60~65세 20%, 65~70세 30%, 70세 이상 40%), 제8항(보유 5~10년 20%, 10~15년 40%, 15년 이상 50%),
         두 공제 합계 80% 한도(제9조 제9항).
     - 세부담상한: 제10조 — 개인, 직전 연도 총세액상당액(재산세+종부세)의 150%. 법인(2.7%·5% 세율 적용)은 적용 없음.
     - 농어촌특별세: 농어촌특별세법 제5조 제1항 제8호 — 종부세 납부세액의 20%.
     [2027년분부터 — 종합부동산세법 법률 제22153호, 2026.12.2 국회 가결 · 2026.12.22 공포 · 2027.1.1 시행(부칙: 시행 이후 납세의무 성립분부터)]
       국가법령정보센터 시행 예정 본문(2026-12-26 대조, docs/tax_reform_2026_law.md):
     - 납세의무자(제7조): 1세대1주택자 공시가격 14억 원 초과(거주 여부와 관계없음 — 그래서 안 사는 1주택도 14억 이하면 0원), 법인 0원, 그 밖의 자 9억 원 초과.
     - 공제(제8조 제1항): 1세대1주택 '소유한 주택에 거주하는 자로서 대통령령으로 정하는 자' 14억, 그 밖의 1세대1주택 12억,
         부부 공동명의 1주택 거주 각 9억·비거주 각 6억, 그 밖의 자 4억 + 5억 × (거주주택가액 ÷ 주택가액 합계).
     - 공정시장가액비율: 100분의 70부터 100분의 100까지 대통령령(시행령 미발표) — 국회예산정책처 「2026년 개정세법 심의 결과」의 정부 계획:
         1세대1주택·지방 1·2주택 70%, 3주택 이상·조정대상지역 다주택 2027년 70%·2028년 80%. 이 계산은 2027년 모두 70%, 2028년부터 3주택 이상 80%(계획값).
     - 세율(제9조 제1항): 2027년분 2주택 이하 0.5·0.7·1.3·1.5·2.0·2.7·3.5%(누진 150만·360만·1,140만·3,090만·8,090만·1억9,970만 원 — 원문 표와 같음),
         2027년분 3주택 이상과 2028년분부터 모든 주택 0.5·0.7·1.3·2.0·3.0·4.0·5.0%. 법인(제9조 제2항) 2027년 3.5%(3주택 이상 5.0%)·2028년부터 5.0%.
     - 1세대1주택 세액공제(제9조 제5항~제11항): 연령 20·30·40%는 그대로. 2027년분은 보유기간 공제(5년 10%·10년 20%·15년 25%)와
         거주기간 공제(5년 20%·10년 40%·15년 50%) 중 큰 것, 2028년분부터 거주기간 공제만. 연령과 합쳐 80% 한도, 금액 한도 2027년 800만·2028년부터 600만 원.
         거주기간은 보유기간 중 거주한 기간을 합산(부득이한 사유로 못 산 기간은 합산 4년까지 인정 — 이 계산에는 넣지 않음). */
  const CPT_BRK = [[3e8, 0.005, 0], [6e8, 0.007, 600000], [12e8, 0.010, 2400000], [25e8, 0.013, 6000000], [50e8, 0.015, 11000000], [94e8, 0.020, 36000000], [Infinity, 0.027, 101800000]];
  const CPT_BRK3 = [[3e8, 0.005, 0], [6e8, 0.007, 600000], [12e8, 0.010, 2400000], [25e8, 0.020, 14400000], [50e8, 0.030, 39400000], [94e8, 0.040, 89400000], [Infinity, 0.050, 183400000]];
  const CPT_FMR = 0.60;
  const ageCredit = a => a >= 70 ? 0.40 : a >= 65 ? 0.30 : a >= 60 ? 0.20 : 0;
  const holdCredit = y => y >= 15 ? 0.50 : y >= 10 ? 0.40 : y >= 5 ? 0.20 : 0;
  const holdCredit27 = y => y >= 15 ? 0.25 : y >= 10 ? 0.20 : y >= 5 ? 0.10 : 0;     // 2027년분 보유기간 공제(제9조 제9항 제2호)
  const residCredit = y => y >= 15 ? 0.50 : y >= 10 ? 0.40 : y >= 5 ? 0.20 : 0;      // 2027년분~ 거주기간 공제(제9조 제8항)
  /* 과세 연도 기준 종부세 규칙표 — status: law(시행 중) · passed(국회 통과 — 공포 여부는 REFORM) */
  const brk = rates => { const caps = [3e8, 6e8, 12e8, 25e8, 50e8, 94e8, Infinity]; let d = 0; return caps.map((c, i) => { if (i) d += caps[i - 1] * (rates[i] - rates[i - 1]); return [c, rates[i], Math.round(d)]; }); };
  const CPT_BRK27 = brk([0.005, 0.007, 0.013, 0.015, 0.020, 0.027, 0.035]), CPT_BRK28 = brk([0.005, 0.007, 0.013, 0.020, 0.030, 0.040, 0.050]);
  const CPT_RULES = [
    { id: 'cpt-now', from: 0, to: 2026, status: 'law', what: '1세대1주택 12억·그 밖 9억 공제, 공정시장가액비율 60%, 2주택 이하 0.5~2.7%·3주택 이상 0.5~5.0%' },
    { id: 'cpt-2027', from: 2027, to: 2027, status: 'passed', capCredit: 800e4, corp: [0.035, 0.05],
      what: '1주택 공시 14억 원 넘을 때만 과세(실제로 살면 14억·안 살면 12억 공제), 다주택 공제 4억 + 5억×(사는 집 값 비율), 공정시장가액비율 70% 이상, 2주택 이하 0.5~3.5%·3주택 이상 0.5~5.0%, 1주택 세액공제 800만 원 한도' },
    { id: 'cpt-2028', from: 2028, to: 9999, status: 'passed', capCredit: 600e4, corp: [0.05, 0.05],
      what: '주택 수 차등 없이 0.5~5.0% 하나의 세율표, 1주택 세액공제는 거주기간 기준·600만 원 한도(그 밖은 2027년과 같음)' }
  ];
  const cptRule = y => CPT_RULES.find(r => y >= r.from && y <= r.to) || CPT_RULES[0];
  /** p: { prices:[공시가격...], corp(법인), one(1세대1주택), age(만 나이), years(보유 연수), prevTotal(작년 재산세+종부세, 선택),
   *      year(과세 연도, 기본 2026), resident(1세대1주택을 실제로 살고 있는지 — 2027년분부터 14억/12억을 가름),
   *      residYears(2027년분~ 1주택 세액공제용 거주 연수 — 없으면 resident 면 보유 연수, 아니면 0),
   *      residPrice(2027년분~ 다주택: 실제로 사는 집의 공시가격 — 없으면 0, 공제 4억) } */
  function compTax(p) {
    const prices = (p.prices || []).filter(x => x > 0), n = prices.length, sum = prices.reduce((s, x) => s + x, 0);
    const one = !p.corp && !!p.one && n === 1;
    const year = p.year || 2026, rule = cptRule(year), next = rule.id !== 'cpt-now';
    const R = { n, sum, one, notes: [], year, rule: rule.id, status: rule.status, lowerBound: false };
    let ded, thr;
    const joint = !p.corp && !!p.joint && n === 1;   // 부부 공동명의 1주택의 한 사람 지분(prices 에 그 사람 지분 공시가격)
    if (!next) { ded = p.corp ? 0 : one ? 12 * EOK : 9 * EOK; thr = ded; }
    else if (p.corp) { ded = 0; thr = 0; R.notes.push('일반 법인 세율(종합부동산세법 제9조 제2항 제3호)로 계산했어요. 공익법인·사회적기업 등 제9조 제2항 제1·2호 법인은 공제·세율이 달라 세무사 확인이 필요해요.'); }
    else if (joint) { ded = p.resident === true ? 9 * EOK : 6 * EOK; thr = ded; R.joint = true;   // 제8조 제1항: 공동명의 1주택 거주 각 9억·그 밖 각 6억
      R.notes.push(year + '년분부터 부부 공동명의 1주택은 한 사람마다 ' + (p.resident === true ? '실제로 살면 9억 원' : '안 살면(또는 모르면) 6억 원') + '을 빼요(종합부동산세법 제8조 제1항).' + (p.resident === true ? '' : ' 살고 있으면 9억 원이라 더 적어져요.')); }
    else if (one) { ded = p.resident === true ? 14 * EOK : 12 * EOK; thr = 14 * EOK;
      if (p.resident === true) R.notes.push('취학·근무·질병 등 부득이한 사유로 잠시 못 사는 경우도 시행령 요건을 갖추면 실제로 사는 것으로 봐요(종합부동산세법 제8조 제2항 — 시행령 전).');
      if (p.resident !== true) R.notes.push(year + '년분부터 1주택은 공시가격 14억 원 넘을 때만 종부세를 내요(종합부동산세법 제7조). 넘으면 실제로 사는 집은 14억, ' + (p.resident === false ? '안 사는 집이라 12억 원을 빼고 계산했어요.' : '사는지 몰라 안 사는 경우(12억 원)로 계산했어요 — 살고 있으면 14억 원을 빼서 더 적어져요.')); }
    else { const rp = Math.min(sum, Math.max(0, p.residPrice || 0)); ded = won(4 * EOK + 5 * EOK * (sum > 0 ? rp / sum : 0)); thr = 9 * EOK; R.residPrice = rp;
      R.notes.push(year + '년분부터 다주택은 공시가격 합계 9억 원 넘을 때만 내고, 넘으면 4억 원 + 5억 원 × (실제로 사는 집 공시가격 ÷ 합계)를 빼요(종합부동산세법 제8조 제1항).' + (rp ? '' : ' 사는 집이 없는 것으로 계산했어요(4억 원) — 이 중 한 집에 살면 더 적어져요.')); }
    R.ded = ded; R.thr = thr;
    const fmr = !next ? CPT_FMR : p._fmr || ((year >= 2028 && n >= 3) ? 0.80 : 0.70);
    R.fmr = fmr; R.fmrPlan = next;
    const base = sum <= thr && thr > 0 ? 0 : Math.max(0, won((sum - ded) * fmr));
    const heavy = !next ? n >= 3 : (year === 2027 && n >= 3);
    let calc, tbl;
    if (p.corp) { const cr = next ? (n >= 3 ? rule.corp[1] : rule.corp[0]) : (n >= 3 ? 0.05 : 0.027); calc = won(base * cr); R.corpRate = cr; }
    else { tbl = !next ? (heavy ? CPT_BRK3 : CPT_BRK) : (year >= 2028 || heavy ? CPT_BRK28 : CPT_BRK27); calc = won(progressive(base, tbl)); }
    if (next && base > 0) { R.lowerBound = fmr === 0.70;
      R.notes.push(year + '년분은 ' + PASSED_PH + ' 개정 종합부동산세법의 공제·세율로 계산했어요. 공정시장가액비율은 시행령(아직 안 나옴)으로 70~100% 안에서 정해져 ' + (fmr === 0.70 ? '법이 정한 최저 70%로 넣었어요 — 실제는 이보다 많을 수 있어요.' : '정부 계획값 80%(3주택 이상, 2028년부터)로 넣었어요.')); }
    // 재산세 (주택별)
    const props = prices.map(pr => propertyTax({ price: pr, one }));
    const propSum = props.reduce((s, x) => s + x.tax, 0);
    // 분모: "주택을 합산하여 주택분 재산세 표준세율로 계산한 재산세 상당액"(시행령 제4조의3 제1항) — 과세표준을 합친 뒤 누진세율 한 번.
    //   (주택별 표준세율 세액의 합이 아님. 국세청·행정안전부 「2026 주택과 세금」 114쪽 사례: 6억+10억 → 3,210,000원. 2026-11-20 수정)
    const propStd = ten(progressive(props.reduce((s, x) => s + x.base0, 0), PT_BRK));
    const ptr = one ? ptRatio(sum, true) : 0.60;
    let propDed = 0;
    if (base > 0 && propStd > 0) propDed = Math.min(calc, propSum, won(propSum * (base * ptr * 0.004) / propStd));
    const afterDed = calc - propDed;
    let creditRate = 0, credit = 0, ageRate = 0, holdRate = 0, residRate = 0, residY = null;
    if (one) {
      ageRate = ageCredit(p.age || 0);
      if (!next) holdRate = holdCredit(p.years || 0);
      else { /* 거주 기간은 말한 값만 — 모르면 보유 기간으로 짐작하지 않고 0년으로 계산하고 '쭉 살았으면' 금액을 함께(ChatGPT #742 B) */
        residY = p.residYears != null ? Math.min(Math.max(0, +p.residYears || 0), p.years != null ? Math.max(+p.years || 0, 0) || Infinity : Infinity) : 0; residRate = residCredit(residY);
        if (year === 2027) holdRate = holdCredit27(p.years || 0);
        if (p.residYears == null && (p.years || 0) >= 5) R.residUnknown = true; }
      const stay = Math.max(holdRate, residRate);   // 2027년분: 보유·거주 중 큰 것(제9조 제9항·제11항), 2028년분~: 거주만(holdRate 0)
      creditRate = Math.min(0.8, ageRate + stay); credit = won(afterDed * creditRate);
      if (rule.capCredit && credit > rule.capCredit) { R.notes.push('세액공제가 ' + year + '년분 한도 ' + man(rule.capCredit) + '을 넘어 한도까지만 뺐어요(종합부동산세법 제9조 제5항).'); R.creditUncapped = credit; credit = rule.capCredit; } }
    let tax = afterDed - credit, capCut = 0;
    if (!p.corp && p.prevTotal > 0) {
      const lim = won(p.prevTotal * 1.5), now = propSum + tax;
      if (now > lim) { capCut = Math.min(tax, now - lim); tax -= capCut; R.notes.push('세부담상한: 올해 재산세+종부세가 작년 합계의 150%(' + man(lim) + ')를 넘는 부분 ' + man(capCut) + '을 뺐습니다.'); }
    }
    const farm = won(tax * 0.2);
    if (R.residUnknown && !p._noAlt) { const a = compTax(Object.assign({}, p, { residYears: p.years || 0, _noAlt: true }));
      if (a.total !== tax + farm) { R.alt = { key: 'residYears', label: '보유한 ' + (p.years || 0) + '년 동안 쭉 살았다면', total: a.total, diff: tax + farm - a.total };
        R.notes.push('세액공제에 쓰는 실제로 산 기간을 몰라 0년으로 계산했어요(보유 기간으로 짐작하지 않아요). ' + R.alt.label + ' ' + man(a.total) + '이에요(제9조 제8항 — 보유기간 중 거주한 기간 합산).'); } }
    if (next && base > 0 && !p._noAlt && (year >= 2028 || n >= 3)) { const fa = fmr === 0.80 ? 0.70 : 0.80;   // 공정시장가액비율 시나리오(시행령 전)
      const b = compTax(Object.assign({}, p, { _noAlt: true, _fmr: fa })); R.fmrAlt = { fmr: fa, total: b.total }; R.notes.push('공정시장가액비율이 ' + Math.round(fa * 100) + '%로 정해지면 ' + man(b.total) + '이에요(시행령으로 70~100% 안에서 정해요 — 아직 안 나옴).'); }
    const rateOf = () => p.corp ? Math.round(R.corpRate * 1000) / 10 + '% 단일' : Math.round((tbl.find(([c]) => base <= c) || [0, 0])[1] * 1000) / 10 + '%' + (heavy ? ' (3주택 이상)' : '');
    return Object.assign(R, { base, heavy, tbl, rateText: rateOf(), marginalDed: tbl ? ((tbl.find(([c]) => base <= c) || [0, 0, 0])[2]) : 0,
      calc, props, propSum, propStd, propDed, ptr, afterDed, creditRate, ageRate, holdRate, residRate, residY, credit, capCut, tax, farm, total: tax + farm,
      holdTotal: tax + farm + props.reduce((s, x) => s + x.total, 0) });
  }

  /* ---------- 증여세 (상속세 및 증여세법) ----------
     기준: 2026년 11월 현재 시행, 확인일 2026-11-18
     - 증여재산공제: 제53조(10년 합산) — 배우자 6억, 직계존속→직계비속 5천만(수증자 미성년 2천만), 직계비속→직계존속 5천만,
         그 밖의 친족(6촌 이내 혈족·4촌 이내 인척) 1천만. 제53조의2 혼인·출산 증여재산공제 1억(2024.1.1 이후 증여, 직계존속→직계비속).
     - 10년 합산: 제47조 제2항 — 같은 사람(증여자가 직계존속이면 그 배우자 포함)에게 10년 안에 받은 1천만 원 이상 증여 합산, 제58조 기납부세액 공제.
     - 세율: 제56조 → 제26조 — 1억 이하 10%, 5억 이하 20%(누진공제 1천만), 10억 이하 30%(6천만), 30억 이하 40%(1.6억), 초과 50%(4.6억).
         최고세율 인하 등 개편안은 시행되지 않음(2024 정부안 국회 부결, 이후 확정 없음).
     - 과세최저한: 제55조 제2항 — 과세표준 50만 원 미만 비과세.
     - 세대생략 할증: 제57조 — 30%, 수증자가 미성년자이고 증여재산가액 20억 초과면 40%.
     - 신고세액공제: 제69조 제2항 — 신고기한(증여일이 속한 달 말일부터 3개월) 안 신고 시 산출세액(공제·감면 뒤)의 3%.
     - 부담부증여: 제47조 제1항 — 수증자가 인수한 채무는 증여재산가액에서 빼고, 그 채무 부분은 증여자의 양도(소득세법 제88조 제1호 후단).
         양도가액 = 채무액, 취득가액 = 증여자 취득가액 × 채무액 ÷ 증여재산가액(소득세법 시행령 제159조).
     [증여 취득세] 지방세법 제11조 제1항 제2호 무상취득 3.5%, 지방교육세 0.3%, 농어촌특별세 0.2%(85㎡ 초과).
         제13조의2 제2항, 시행령 제28조의6 — 조정대상지역 안 시가표준액 3억 이상 주택 무상취득 12%(지방교육세 0.4%, 농특세 1.0%),
         1세대1주택자가 배우자·직계존비속에게 증여하면 제외(2026.1.1 시행 개정법에서도 유지 — 행정안전부 2025.12.31 안내).
         과세표준: 제10조의2 시가인정액(2023.1.1~). 부담부증여 채무 부분은 유상취득(제7조 제11항·제12항, 배우자·직계존비속은 채무 상환능력 증명 시). */
  const GIFT_BRK = [[1e8, 0.10, 0], [5e8, 0.20, 10000000], [10e8, 0.30, 60000000], [30e8, 0.40, 160000000], [Infinity, 0.50, 460000000]];
  const GIFT_DED = { spouse: 6e8, child: 5e7, minor: 2e7, parent: 5e7, relative: 1e7, other: 0 };
  const GIFT_REL = { spouse: '배우자', child: '직계존속(부모·조부모) → 성년 자녀', minor: '직계존속(부모·조부모) → 미성년 자녀', parent: '직계비속(자녀) → 부모', relative: '그 밖의 친족', other: '친족 아님' };
  /** p: { value(증여재산가액 시가), debt(인수 채무), rel, prior(10년 안 같은 증여자 합산액), priorTax(그때 낸 증여세), marriage(혼인·출산 공제), skip(세대생략), filed(기한 내 신고),
   *      dedUsed(10년 안 다른 증여자 — 예: 아버지 뒤 할아버지 — 증여 때 이미 쓴 같은 종류 증여재산공제. 제53조 공제 한도는 수증자 기준 10년 합계) } */
  function giftTax(p) {
    const R = { notes: [] };
    const debt = Math.min(p.debt || 0, p.value);
    const net = p.value - debt;
    const prior = p.prior || 0;
    const total = net + prior;
    const canMarry = p.rel === 'child' || p.rel === 'minor';
    const ded = Math.min(total, Math.max(0, (GIFT_DED[p.rel] || 0) - Math.max(0, p.dedUsed || 0)) + (p.marriage && canMarry ? 1e8 : 0));
    let base = Math.max(0, total - ded);
    if (base < 500000) base = 0;
    const calc = won(progressive(base, GIFT_BRK));
    const skip = !!p.skip && canMarry;
    const skipRate = skip ? (p.rel === 'minor' && p.value > 20 * EOK ? 0.4 : 0.3) : 0;
    const surcharge = won(calc * skipRate);
    const priorTax = Math.min(p.priorTax || 0, calc + surcharge);
    const after = calc + surcharge - priorTax;
    const filing = p.filed === false ? 0 : won(after * 0.03);
    const tax = after - filing;
    return Object.assign(R, { debt, net, prior, total, ded, base, calc, skipRate, surcharge, priorTax, filing, tax,
      rate: base ? (GIFT_BRK.find(([c]) => base <= c)[1]) : 0, relText: GIFT_REL[p.rel] || '' });
  }
  /** 부담부증여 채무 부분 양도차익 안분 (증여자의 양도세 계산 재료) */
  function giftDebtGain(value, debt, donorAcq) {
    if (!(debt > 0) || !(value > 0)) return null;
    const acq = won(donorAcq * debt / value);
    return { salePrice: debt, acqPrice: acq, gain: debt - acq, share: debt / value };
  }
  /** a: { value(시가인정액), stdPrice(공시가격), debt, adj(조정대상지역), donorOne(증여자 1세대1주택), close(배우자·직계존비속), over85, recvHouses(받은 뒤 수증자 주택 수) } */
  function giftAcqTax(a) {
    const debt = Math.min(a.debt || 0, a.value), giftPart = a.value - debt;
    const heavy = !!a.adj && a.stdPrice >= 3 * EOK && !(a.donorOne && a.close);
    const rate = heavy ? 0.12 : 0.035, eduRate = heavy ? 0.004 : 0.003, farmRate = a.over85 ? (heavy ? 0.01 : 0.002) : 0;
    const g = { base: giftPart, rate, acq: won(giftPart * rate), eduRate, edu: won(giftPart * eduRate), farmRate, farm: won(giftPart * farmRate) };
    g.total = g.acq + g.edu + g.farm;
    let d = null;
    if (debt > 0) {
      const t = acqTax({ price: a.value, houses: a.recvHouses || 1, adj: !!a.adj, over85: !!a.over85 });
      d = { base: debt, rate: t.rate, acq: won(debt * t.rate), eduRate: t.eduRate, edu: won(debt * t.eduRate), farmRate: t.farmRate, farm: won(debt * t.farmRate), heavy: t.heavy };
      d.total = d.acq + d.edu + d.farm;
    }
    return { heavy, gift: g, debt: d, total: g.total + (d ? d.total : 0),
      why: heavy ? '조정대상지역 안 공시가격 3억 원 이상 주택 증여라 12% 중과' : a.adj && a.stdPrice >= 3 * EOK ? '조정대상지역 3억 이상이지만 1세대1주택자가 배우자·직계존비속에게 증여해 중과 제외, 3.5%' : '무상취득 기본세율 3.5%' };
  }

  /* ---------- 기준일 · 적용 조항 · 지원 범위 (화면 결과마다 표시: tax/tax-trust.js) ----------
     세법이 바뀌면 AS_OF 와 해당 항목을 고치고 tools/tax-official-test.js 를 다시 돌린다. 출처: docs/tax_rules_sources.md */
  const AS_OF = '2026-11-21';
  const LAW = {
    cgt: { name: '양도소득세', arts: ['소득세법 제55조(세율)', '제89조 제1항 제3호(1세대1주택 비과세·12억)', '제95조(장기보유특별공제 표1·표2)', '제103조(기본공제 250만)', '제104조(단기·중과세율)', '시행령 제154조·제155조·제160조·제167조의10·제167조의11', '지방세법 제103조의3(지방소득세 10%)', '개정 소득세법(법률 제22151호, 2026.12.22 공포 — 2027년 양도분부터 10년 거주 1주택 기본공제 2,500만, 2026.11~2028년 중과 한시 완화(부칙 제14조), 2028년 양도분부터 장기거주 소득공제·한도, 팔 날짜 기준 적용)'] },
    acq: { name: '취득세', arts: ['지방세법 제11조 제1항 제8호(주택 유상 1~3%)', '제13조의2(다주택 중과)', '시행령 제28조의5(일시적 2주택 — 조정→조정 2년, 그 밖 3년)', '제151조(지방교육세)', '지방세특례제한법 제36조의3(생애최초 감면 200만·300만 원)', '농어촌특별세법 제5조'] },
    prop: { name: '재산세', arts: ['지방세법 제110조·시행령 제109조(공정시장가액비율)', '제111조·제111조의2(세율·1주택 특례)', '제112조(도시지역분)', '제122조(세부담상한)', '제151조(지방교육세)'] },
    cpt: { name: '종합부동산세', arts: ['종합부동산세법 제8조(과세표준·공제 12억/9억)', '제9조(세율·세액공제)', '제10조(세부담상한)', '시행령 제2조의4(공정시장가액비율 60%)·제4조의3', '농어촌특별세법 제5조', '개정 종합부동산세법(법률 제22153호, 2026.12.22 공포 — 2027년분부터 1주택 14억 원 초과 과세·공제·세율·세액공제)'] },
    gift: { name: '증여세', arts: ['상속세 및 증여세법 제26조·제56조(세율)', '제47조(10년 합산·부담부증여)', '제53조·제53조의2(증여재산공제)', '제57조(세대생략 할증)', '제69조(신고세액공제 3%)', '지방세법 제11조 제1항 제2호·제13조의2 제2항(증여 취득세)'] }
  };
  LAW.order = { name: '다주택 매도 순서', arts: LAW.cgt.arts.concat(['소득세법 제104조 제5항(같은 해 비교과세)']) };
  LAW.xfer = { name: '양도·저가 양도·증여·상속 비교', arts: ['소득세법 제101조·시행령 제167조 제3항(저가 양도 부당행위)', '상속세 및 증여세법 제35조·시행령 제26조(저가 양수 증여)', '제13조·제14조·제18조~제22조·제23조의2·제24조·제26조·제28조·제69조(상속세)', '제47조·제53조·제56조·제57조(증여세)', '지방세법 제7조 제11항 제4호·제10조의3(가족 간 저가 취득)', '제11조 제1항 제1호·제2호, 제13조의2 제2항, 제15조 제1항(상속·증여 취득세)', '소득세법 제97조의2(이월과세)'] };
  /** 이 계산기가 정확히 계산하지 못하는 경우: [경우, 이유 한 줄] — 결과 숫자를 단정하지 않고 세무사 확인을 안내 */
  const SCOPE = {
    cgt: [
      ['상생임대주택 특례', '직전 임대료 5% 이내 증액 등 요건 판정이 필요하고, 특례가 2026년 말 종료돼 적용 여부가 계약 시점에 따라 달라요.'],
      ['조합원입주권·분양권이 있거나 그것을 파는 경우', '주택 수 산정·세율(1년 미만 70%, 그 밖 60%)·비과세 특례가 주택과 달라 이 계산에 넣지 않았어요.'],
      ['공동명의(부부 등 지분 보유)', '지분별로 사람마다 따로 계산하고 기본공제도 각자 받아요. 한 사람 기준인 이 계산과 달라요.'],
      ['취득가액을 모르는 경우(환산취득가액·기준시가)', '환산취득가액과 필요경비 개산공제(3%) 계산, 가산세 여부를 확인해야 해요.'],
      ['필요경비', '취득세·중개보수·자본적 지출(샷시·확장 등)은 넣을 수 있지만, 도배·수리 같은 수익적 지출과 대출이자는 경비가 아니에요. 넣으신 금액은 증빙이 있다고 보고 계산해요.'],
      ['상속·증여받은 집', '취득가액(신고가액)과 보유기간 기산일, 배우자·직계존비속 증여 후 10년 안 양도 시 이월과세가 달라요.'],
      ['부담부증여의 양도세', '채무 부분 양도차익 안분은 보여 드리지만 주택 수·비과세·중과 판정은 세무사 확인이 필요해요.'],
      ['다가구·겸용주택, 농어촌·장기임대·감면주택, 1세대 판정(분가·합가)', '시행령의 별도 특례 판정이 필요해 이 계산에 넣지 않았어요.'],
      ['비거주자·법인, 미등기 양도', '세율과 공제가 달라 이 계산 범위 밖이에요.']
    ],
    acq: [
      ['생애최초 감면의 요건 판정', '본인·배우자 무주택 여부(20㎡ 이하·시가표준액 100만 원 이하 주택, 상속 공유지분 처분 등 예외), 소형주택·인구감소지역 해당 여부는 고르신 대로 계산해요. 지방교육세는 감면 전 금액으로 넣었어요.'],
      ['출산·양육 가구 감면(500만 원 한도) 등 다른 감면', '지방세특례제한법 제36조의5 등 다른 감면은 넣지 않았어요.'],
      ['공시가격 1억 원 이하 주택, 법인 취득, 오피스텔·분양권·입주권의 주택 수', '중과 제외·주택 수 산정 규정이 따로 있어요.'],
      ['조정대상지역 일시적 2주택의 처분 기한', '종전·새 집이 모두 조정대상지역이면 2년, 아니면 3년이에요(지방세법 시행령 제28조의5, 2026.10.1 시행). 2026년 8월 26일 이전에 계약한 집은 3년이 적용된다고 알려져 있어 계약일이 그 무렵이면 구청 세무과에 확인해 주세요.'],
      ['고급주택 중과, 상속·원시취득', '세율이 달라 이 계산 범위 밖이에요.'],
      ['6억~9억 원 구간 세율의 소수점', '법 문언·행정안전부 안내대로 세율을 소수점 넷째 자리(예: 7억 1.67%)까지 계산해요. 서울시 「알기 쉬운 지방세」 예시는 1.6667%로 적어 7억이면 2만 원 남짓 차이가 나요 — 고지·신고 금액은 구청 계산을 따르세요.']
    ],
    prop: [
      ['부부 공동명의·다가구·겸용주택', '지분·용도별로 나눠 과세돼 이 계산과 달라요.'],
      ['지역자원시설세(소방분)', '건축물 시가표준액이 필요해 넣지 않았어요.'],
      ['세부담상한(작년 세액 기준)', '작년 세액을 넣으셨을 때만 근사로 반영해요.']
    ],
    cpt: [
      ['부부 공동명의 1주택 특례 신청', '1주택자 방식(12억 공제·세액공제)과 각자 9억 공제 중 유리한 쪽을 골라야 해서 따로 계산이 필요해요.'],
      ['합산배제 임대주택·일시적 2주택·상속주택·지방 저가주택 특례', '주택 수와 1세대1주택 판정이 달라져요.'],
      ['재산세 세부담상한이 적용된 경우의 재산세 공제', '실제 부과된 재산세로 공제하므로 고지서와 다를 수 있어요.']
    ],
    gift: [
      ['시가(매매사례가액·감정가액) 판정', '넣으신 금액을 시가로 보고 계산해요. 비슷한 아파트 거래가·감정가와 다르면 세액이 달라져요.'],
      ['부담부증여에서 채무 인수가 인정되는지', '배우자·직계존비속 간에는 채무 상환능력 입증이 필요해요.'],
      ['창업자금·가업승계 특례, 비거주자, 저가양수·고가양도', '이 계산 범위 밖이에요.'],
      ['증여 취득세 12% 중과 판정의 주택 수', '증여하는 세대의 주택 수에는 오피스텔·조합원입주권·분양권도 들어가요(「주택과 세금」 48쪽). 1세대1주택자가 배우자·직계존비속(2026년부터 계부모·배우자의 자녀 포함 — 지방세법 시행령 제28조의6)에게 주면 중과하지 않아요.'],
      ['다른 직계존속(예: 할아버지)에게도 10년 안에 증여받은 경우', '증여재산공제(성년 5천만·미성년 2천만 원)는 받는 사람 기준 10년에 한 번이라, 다른 분 증여 때 이미 쓴 공제만큼 줄어요. 이 화면은 같은 분 증여만 합쳐요.']
    ],
    xfer: [
      ['장애인 공제의 기대여명', '장애인 공제(1천만 원 × 기대여명 연수)는 통계청 생명표의 성별·나이별 기대여명을 직접 넣으셔야 해요(상속세 및 증여세법 제20조). 넣지 않으면 0으로 계산해요.'],
      ['배우자 상속공제 5억 초과분', '배우자가 받을 금액을 넣으면 법정상속분(배우자 1.5 : 자녀 각 1)·30억 원 한도 안에서 반영해요. 배우자의 10년 안 사전증여, 상속 포기, 분할 기한(신고기한 뒤 9개월) 안 등기 여부는 따지지 않았어요(제19조).'],
      ['상속세 증여세액공제 한도', '미리 증여한 재산의 증여세를 산출세액 범위에서 빼는 단순 계산이에요. 상속인이 여럿이면 각자 한도 계산이 필요해요(제28조).'],
      ['다른 상속재산·채무, 봉안시설 비용', '넣어 주신 값만 반영해요. 장례비는 500만~1천만 원 범위로 넣고, 봉안시설·자연장지 비용(500만 원 한도)은 넣지 않았어요(제14조, 시행령 제9조).'],
      ['가족 사이 매매가 증여로 추정되는 경우', '대금을 실제로 주고받은 증빙이 없으면 저가 양도가 아니라 증여로 봐요(제44조).'],
      ['12억 원 넘는 1세대1주택의 부담부증여', '비과세 판정·12억 초과분 안분을 채무 부분에 어떻게 나누는지 공식 계산 사례를 찾지 못해 금액을 단정하지 않고 세무사 확인으로 표시해요.'],
      ['상속주택 0.8% 특례의 농어촌특별세(85㎡ 초과)', '국세청·서울시 책자의 세율표에 0.8% 특례 줄이 없어 0원으로 두고 세무사 확인으로 표시해요.']
    ]
  };
  SCOPE.order = SCOPE.cgt;


  /* ---------- 계산 과정(한 줄씩) — 화면 '계산 과정 보기'와 내 비서 계산표가 같은 줄을 씀 (대표 12/26 14:06 '계산 과정도 그대로 볼 수 있게') ----------
     줄 모양: { k: 항목, v: 금액(원, 숫자) 또는 글, op: '−'|'+'|'='|'', f: 어떻게 계산했는지(숫자 그대로), law: 근거 조문 } */
  const fw = v => { v = Math.round(v || 0); return v === 0 ? '0원' : Math.abs(v) >= 1e6 || v % 10000 === 0 ? man(v) : v.toLocaleString('ko-KR') + '원'; };   // 100만 원 이상은 '1억 2,345만 원'(만 원 반올림), 그보다 작은 세금은 원 단위 그대로
  const pc = r => (Math.round(r * 100000) / 1000) + '%';
  const brkOf = (tbl, base) => tbl.find(([c]) => base <= c) || tbl[tbl.length - 1];
  function cgtSteps(R, p) {
    const S = [], L = '소득세법 ';
    S.push({ k: '양도가액', v: p.salePrice, op: '', f: '판 값', law: L + '제96조' });
    S.push({ k: '취득가액', v: p.acqPrice, op: '−', f: '산 값', law: L + '제97조 제1항 제1호' });
    S.push({ k: '필요경비', v: p.expenses || 0, op: '−', f: p.expNote || '살 때 취득세·중개보수·자본적 지출(넣은 값)', law: L + '제97조 제1항 제2호, 시행령 제163조' });
    S.push({ k: '양도차익', v: R.gain, op: '=', f: fw(p.salePrice) + ' − ' + fw(p.acqPrice) + ' − ' + fw(p.expenses || 0), law: L + '제95조 제1항' });
    if (R.gain <= 0) { S.push({ k: '낼 세금', v: 0, op: '=', f: '차익이 없어 세금이 없어요', law: L + '제95조' }); return S; }
    if (R.exempt === 'full') { S.push({ k: '1세대1주택 비과세', v: 0, op: '=', f: '보유 ' + R.holdY + '년' + (R.residM ? '·거주 ' + Math.floor(R.residM / 12) + '년 ' + (R.residM % 12) + '개월' : '') + ', 양도가액 12억 원 이하', law: L + '제89조 제1항 제3호, 시행령 제154조' }); return S; }
    if (R.exempt === 'partial') S.push({ k: '과세 양도차익(12억 원 초과분)', v: R.taxableGain, op: '=', f: fw(R.gain) + ' × (' + fw(p.salePrice) + ' − 12억 원) ÷ ' + fw(p.salePrice), law: L + '제95조 제3항, 시행령 제160조 제1항' });
    const yr = (p.saleDate || '').slice(0, 4), reform = R.ltdName === '장기거주 소득공제';
    const lf = R.heavy > 0 ? '다주택 중과 대상이라 공제 없음' : R.holdY < 3 ? '보유 3년 미만이라 공제 없음'
      : fw(R.taxableGain) + ' × ' + pc(R.ltdRate) + (R.ltdTable === 2 ? ' (보유 ' + R.holdY + '년 ' + pc(R.ltdHold || 0) + ' + 거주 ' + R.residY + '년 ' + pc(R.ltdResid || 0) + ')' : ' (보유 ' + R.holdY + '년' + (reform && R.ltdResid ? '·거주 ' + R.residY + '년 중 큰 것' : '') + ')')
        + (R.ltdCapped ? ' = ' + fw(R.ltdUncapped) + ' → 한도 ' + fw(R.ltdCap) : '');
    S.push({ k: (R.ltdName || '장기보유특별공제') + ' ' + pc(R.ltdRate), v: R.ltd, op: '−', f: lf,
      law: reform ? L + '제95조 제4항~제8항(법률 제22151호, ' + yr + '년 양도분)' : L + '제95조 제2항 ' + (R.ltdTable === 2 ? '표2' : '표1') + (R.heavy > 0 ? ' 단서' : '') });
    S.push({ k: '양도소득금액', v: R.income, op: '=', f: fw(R.taxableGain) + ' − ' + fw(R.ltd), law: L + '제95조 제1항' });
    const bd = Math.min(R.basicDed != null ? R.basicDed : BASIC_DED, R.income);
    S.push({ k: '기본공제', v: bd, op: '−', f: R.relatedExcluded ? '10년 거주 1주택이지만 특수관계인에게 팔아 2,500만 원 대신 250만 원' : R.basicLong ? '10년 이상 거주·양도가액 30억 원 이하 1세대1주택: 250만 원 + 장기거주주택 추가 ' + fw(R.basicLong) + ' (특수관계인 양도 제외)' : '1년에 한 번 250만 원(그해 다른 양도가 없다고 봄)', law: L + '제103조' + (R.basicLong ? ' 제1항 단서(2027년 양도분부터)' : '') });
    S.push({ k: '과세표준', v: R.base, op: '=', f: fw(R.income) + ' − ' + fw(bd), law: L + '제92조' });
    const [, r0, d0] = brkOf(BRACKETS, R.base), add = R.heavy || 0;
    const gen = fw(R.base) + ' × ' + pc(r0 + add) + ' − 누진공제 ' + fw(d0);
    const rheavy = (R.rules || []).find(id => /^heavy/.test(id));
    const hLaw = !add ? '' : R.fileRule && R.heavy === R.fileRule.eased ? ', 개정 소득세법 부칙 제14조 제2항(2027년 이후 신고)' : rheavy ? ', 제104조 제8항(한시 완화 — 대상 주택 시행령 위임)' : ', 제104조 제7항(중과)';
    const sf = R.kind === 'short70' || R.kind === 'short60' ? fw(R.base) + ' × ' + (R.kind === 'short70' ? '70%' : '60%') + (add ? ' 와 ' + gen + ' 중 큰 것' : '') : gen;
    S.push({ k: '산출세액(' + R.rateText + ')', v: R.tax, op: '=', f: sf + (add ? ' (기본세율 ' + pc(r0) + ' + 중과 ' + Math.round(add * 100) + '%p)' : ''),
      law: L + (R.kind === 'basic' ? '제55조 제1항' : '제104조 제1항 ' + (R.kind === 'short70' ? '제3호' : '제2호')) + hLaw });
    S.push({ k: '감면·세액공제', v: 0, op: '−', f: '넣은 조건에 해당하는 감면 없음(지방 이주 감면 등은 세무사 확인)', law: '조세특례제한법' });
    S.push({ k: '지방소득세(10%)', v: R.local, op: '+', f: fw(R.tax) + ' × 10%', law: '지방세법 제103조의3' });
    S.push({ k: '납부할 세금', v: R.total, op: '=', f: fw(R.tax) + ' + ' + fw(R.local) + ' = ' + R.total.toLocaleString('ko-KR') + '원', law: '' });
    if (R.alt) S.push({ k: '참고: ' + R.alt.label, v: R.alt.total, op: '', f: '중과 +' + Math.round(R.alt.heavy * 100) + '%p로 계산 — 위 금액보다 ' + fw(R.alt.diff) + ' 적어요', law: '개정 소득세법(법률 제22151호) 부칙 제14조 제2항' });
    return S;
  }
  function cgtNonHouseSteps(R, p) {
    const S = [], L = '소득세법 ';
    S.push({ k: '양도가액', v: p.salePrice, op: '', f: '판 값', law: L + '제96조' }, { k: '취득가액', v: p.acqPrice, op: '−', f: '산 값', law: L + '제97조' }, { k: '필요경비', v: p.expenses || 0, op: '−', f: p.expNote || '넣은 값', law: L + '제97조' });
    S.push({ k: '양도차익', v: R.gain, op: '=', f: fw(p.salePrice) + ' − ' + fw(p.acqPrice) + ' − ' + fw(p.expenses || 0), law: L + '제95조 제1항' });
    if (R.gain <= 0) return S;
    S.push({ k: '장기보유특별공제 ' + pc(R.ltdRate), v: R.ltd, op: '−', f: R.ltdRate ? fw(R.gain) + ' × ' + pc(R.ltdRate) + ' (보유 ' + R.holdY + '년)' : '보유 3년 미만이라 없음', law: L + '제95조 제2항 표1' });
    S.push({ k: '양도소득금액', v: R.income, op: '=', f: fw(R.gain) + ' − ' + fw(R.ltd), law: L + '제95조' }, { k: '기본공제', v: R.income - R.base, op: '−', f: '연 250만 원', law: L + '제103조' }, { k: '과세표준', v: R.base, op: '=', f: fw(R.income) + ' − ' + fw(R.income - R.base), law: L + '제92조' });
    const [, r0, d0] = brkOf(BRACKETS, R.base);
    S.push({ k: '산출세액(' + R.kindRate + ')', v: R.tax, op: '=', f: R.holdY < 2 ? fw(R.base) + ' × ' + (R.holdY < 1 ? '50%' : '40%') : fw(R.base) + ' × ' + pc(r0 + (/10%p/.test(R.kindRate) ? 0.1 : 0)) + ' − 누진공제 ' + fw(d0), law: L + '제104조 제1항' + (/10%p/.test(R.kindRate) ? ' 제8호(비사업용 토지)' : '') });
    S.push({ k: '지방소득세(10%)', v: R.local, op: '+', f: fw(R.tax) + ' × 10%', law: '지방세법 제103조의3' }, { k: '납부할 세금', v: R.total, op: '=', f: fw(R.tax) + ' + ' + fw(R.local), law: '' });
    return S;
  }
  function acqSteps(r, price) {
    const S = [{ k: '취득가액', v: price, op: '', f: '산 값', law: '지방세법 제10조의3' }];
    const six9 = !r.heavy && r.rate > 0.01 && r.rate < 0.03 && price > 6 * EOK && price <= 9 * EOK;
    S.push({ k: '취득세 ' + pc(r.rate), v: r.acq, op: '', f: fw(price) + ' × ' + pc(r.rate) + (six9 ? ' (6억~9억 구간: 취득가액 × 2 ÷ 3억 − 3 = ' + pc(r.rate) + ')' : '') + ' — ' + (r.why || ''),
      law: r.heavy ? '지방세법 제13조의2' : r.kind && !isHouseKind(r.kind) ? '지방세법 제11조 제1항 제7호' : '지방세법 제11조 제1항 제8호' });
    if (r.relief) S.push({ k: '생애최초 감면', v: r.relief, op: '−', f: '산출 취득세 ' + fw(r.acq) + ', 한도 ' + fw(r.reliefCap), law: '지방세특례제한법 제36조의3' });
    S.push({ k: '지방교육세 ' + pc(r.eduRate), v: r.edu, op: '+', f: fw(price) + ' × ' + pc(r.eduRate), law: '지방세법 제151조 제1항 제1호' });
    S.push({ k: '농어촌특별세 ' + pc(r.farmRate), v: r.farm, op: '+', f: r.farm ? fw(price) + ' × ' + pc(r.farmRate) + (r.reliefFarm ? ' + 감면세액 × 20%' : '') : '전용 85㎡ 이하 주택은 없음', law: '농어촌특별세법 제5조' });
    S.push({ k: '합계', v: r.total, op: '=', f: fw(r.acq) + (r.relief ? ' − ' + fw(r.relief) : '') + ' + ' + fw(r.edu) + ' + ' + fw(r.farm), law: '' });
    return S;
  }
  function propSteps(r, price) {
    const L = '지방세법 ', tbl = r.special ? PT_BRK_ONE : PT_BRK, [, r0, d0] = brkOf(tbl, r.base);
    const S = [{ k: '공시가격', v: price, op: '', f: '6월 1일 기준 공시가격', law: L + '제110조 제1항' },
      { k: '과세표준', v: r.base, op: '=', f: fw(price) + ' × 공정시장가액비율 ' + pc(r.ratio) + (r.base < r.base0 ? ' = ' + fw(r.base0) + ' → 상한 ' + fw(r.base) : ''), law: '지방세법 시행령 제109조' + (r.base < r.base0 ? ', 제110조 제3항(과세표준상한)' : '') },
      { k: '재산세(' + r.rate + ')', v: r.tax, op: '=', f: fw(r.base) + ' × ' + pc(r0) + ' − 누진공제 ' + fw(d0) + (r.tax < ten(progressive(r.base, tbl)) ? ' → 세부담상한으로 ' + fw(r.tax) : ''), law: L + (r.special ? '제111조의2' : '제111조 제1항 제3호') + (r.burdenRate ? ', 제122조' : '') },
      { k: '도시지역분', v: r.urban, op: '+', f: fw(r.base) + ' × 0.14%', law: L + '제112조' },
      { k: '지방교육세', v: r.edu, op: '+', f: fw(r.tax) + ' × 20%', law: L + '제151조 제1항 제6호' },
      { k: '합계', v: r.total, op: '=', f: fw(r.tax) + ' + ' + fw(r.urban) + ' + ' + fw(r.edu), law: '10원 미만 버림' }];
    return S;
  }
  function cptSteps(r) {
    const L = '종합부동산세법 ', nx = r.rule !== 'cpt-now', S = [];
    S.push({ k: r.joint ? '이 사람 지분 공시가격' : '공시가격 합계(' + r.n + '채)', v: r.sum, op: '', f: '6월 1일 기준', law: L + '제7조' });
    if (r.base <= 0) { S.push({ k: '종부세', v: 0, op: '=', f: r.thr && r.sum <= r.thr ? '합계가 ' + fw(r.thr) + ' 이하라 내지 않아요' : '공제 뒤 남는 금액이 없어요', law: L + '제7조' + (nx ? '(' + r.year + '년분)' : '') }); return S; }
    const df = r.joint ? '부부 공동명의 1주택 한 사람: ' + (r.ded === 9 * EOK ? '실제로 살면 9억 원' : '안 살면(또는 모르면) 6억 원') : r.one ? (nx ? (r.ded === 14 * EOK ? '실제로 사는 1주택 14억 원' : '안 사는(또는 모르는) 1주택 12억 원 — 14억 원을 넘어 과세') : '1세대1주택 12억 원')
      : r.ded === 0 ? '법인은 공제 없음' : nx ? '4억 원 + 5억 원 × (사는 집 ' + fw(r.residPrice || 0) + ' ÷ ' + fw(r.sum) + ')' : '그 밖의 개인 9억 원';
    S.push({ k: '공제액', v: r.ded, op: '−', f: df, law: L + '제8조 제1항' });
    S.push({ k: '과세표준', v: r.base, op: '=', f: '(' + fw(r.sum) + ' − ' + fw(r.ded) + ') × 공정시장가액비율 ' + pc(r.fmr) + (nx ? '(시행령 전 — ' + (r.fmr === 0.7 ? '법정 최저' : '정부 계획값') + ')' : ''), law: L + '제8조 제1항, 시행령 제2조의4' });
    S.push({ k: '산출세액(' + r.rateText + ')', v: r.calc, op: '=', f: r.corpRate ? fw(r.base) + ' × ' + pc(r.corpRate) : fw(r.base) + ' × ' + pc(brkOf(r.tbl, r.base)[1]) + ' − 누진공제 ' + fw(r.marginalDed), law: L + (r.corpRate ? '제9조 제2항' : '제9조 제1항') + (nx ? '(' + r.year + '년분 세율표)' : '') });
    S.push({ k: '재산세 겹친 부분 빼기', v: r.propDed, op: '−', f: '재산세 ' + fw(r.propSum) + ' × (과세표준 × ' + pc(r.ptr) + ' × 0.4%) ÷ ' + fw(r.propStd), law: L + '제9조 제3항, 시행령 제4조의3' });
    if (r.one) S.push({ k: '1주택 세액공제 ' + pc(r.creditRate), v: r.credit, op: '−', f: fw(r.afterDed) + ' × (나이 ' + pc(r.ageRate) + ' + ' + (nx ? (r.year === 2027 ? '보유 ' + pc(r.holdRate) + '·거주 ' + pc(r.residRate) + ' 중 큰 것' : '거주 ' + (r.residY || 0) + '년 ' + pc(r.residRate)) : '보유 ' + pc(r.holdRate)) + ', 합계 80% 한도)' + (r.creditUncapped ? ' = ' + fw(r.creditUncapped) + ' → 한도 ' + fw(r.credit) : ''), law: L + '제9조 제5항~제' + (nx ? '11' : '9') + '항' });
    if (r.capCut) S.push({ k: '세부담상한 넘는 부분', v: r.capCut, op: '−', f: '작년 재산세+종부세의 150% 초과분', law: L + '제10조' });
    S.push({ k: '종합부동산세', v: r.tax, op: '=', f: fw(r.calc) + ' − ' + fw(r.propDed) + (r.one ? ' − ' + fw(r.credit) : '') + (r.capCut ? ' − ' + fw(r.capCut) : ''), law: '' });
    S.push({ k: '농어촌특별세(20%)', v: r.farm, op: '+', f: fw(r.tax) + ' × 20%', law: '농어촌특별세법 제5조 제1항 제8호' });
    S.push({ k: '납부할 세금', v: r.total, op: '=', f: fw(r.tax) + ' + ' + fw(r.farm) + ' = ' + r.total.toLocaleString('ko-KR') + '원', law: '' });
    if (r.alt) S.push({ k: '참고: ' + r.alt.label, v: r.alt.total, op: '', f: '세액공제 거주 기간을 보유 기간과 같게 넣으면', law: L + '제9조 제8항' });
    if (r.fmrAlt) S.push({ k: '참고: 공정시장가액비율 ' + Math.round(r.fmrAlt.fmr * 100) + '%라면', v: r.fmrAlt.total, op: '', f: '시행령(미발표)으로 70~100% 안에서 정해져요', law: L + '제8조 제1항' });
    return S;
  }
  function giftSteps(g, value) {
    const L = '상속세 및 증여세법 ', S = [{ k: '증여재산가액', v: value, op: '', f: '시가', law: L + '제60조' }];
    if (g.debt) S.push({ k: '넘겨받은 빚', v: g.debt, op: '−', f: '부담부증여', law: L + '제47조 제1항' });
    if (g.prior) S.push({ k: '10년 안 같은 분 증여 합산', v: g.prior, op: '+', f: '', law: L + '제47조 제2항' });
    S.push({ k: '증여재산공제', v: g.ded, op: '−', f: g.relText, law: L + '제53조·제53조의2' });
    S.push({ k: '과세표준', v: g.base, op: '=', f: fw(g.total) + ' − ' + fw(g.ded) + (g.base === 0 && g.total > g.ded ? ' (50만 원 미만이라 0)' : ''), law: L + '제55조' });
    const [, r0, d0] = brkOf(GIFT_BRK, g.base);
    S.push({ k: '산출세액', v: g.calc, op: '=', f: g.base ? fw(g.base) + ' × ' + pc(r0) + ' − 누진공제 ' + fw(d0) : '과세표준 없음', law: L + '제56조·제26조' });
    if (g.surcharge) S.push({ k: '세대생략 할증', v: g.surcharge, op: '+', f: fw(g.calc) + ' × ' + pc(g.skipRate), law: L + '제57조' });
    if (g.priorTax) S.push({ k: '이전에 낸 증여세', v: g.priorTax, op: '−', f: '', law: L + '제58조' });
    S.push({ k: '신고세액공제 3%', v: g.filing, op: '−', f: g.filing ? '(' + fw(g.calc + g.surcharge - g.priorTax) + ') × 3%' : '기한 안 신고 안 함', law: L + '제69조 제2항' });
    S.push({ k: '증여세', v: g.tax, op: '=', f: '', law: '' });
    return S;
  }
  /** 화면·AI 공용: 줄 → { label, value, note } (note = 계산식 · 조문) */
  const stepRows = (S, fmt) => (S || []).map(x => ({ label: x.k, value: typeof x.v === 'number' ? (x.op === '−' && x.v ? '−' : x.op === '+' && x.v ? '+' : '') + (fmt || fw)(x.v) : String(x.v), note: [x.f, x.law].filter(Boolean).join(' · ') }));

  /** 계산 기준 한 줄(AI 계산표·화면 공용): 현행 법령 확인일 + 공포된 개정 세법(법률 번호·공포일·시행일) + 확인일 */
  function lawAsOf() {   // '세법 기준일' 표지는 그대로(다른 화면·시험이 이 말로 찾음). 시행 연도는 넣지 않음 — 답에 없는 연도로 보일 수 있어 시행일은 계산 가정 줄이 연도별로 말함
    return '세법 기준일 ' + koD0(AS_OF) + '(시행 중인 법령)' + (REFORM.promulgated ? ' · ' + koD0(REFORM.promulgatedOn) + ' 공포 개정 세법 반영(' + REFORM.lawNo + ')' : ' · ' + PASSED_PH + ' 개정안 반영') + ' · 국가법령정보센터 ' + koD0(REFORM.checked) + ' 확인';
  }
  const API = { lawAsOf, calcCGT, timeline, lawAdvice, reformLine, rulesAt, CGT_RULES, RULE_STATUS, REFORM, compareOrders, acqTax, buyerAcqTax, basicTax, tempTwoDeadline, fullYears, fullMonths, addMonths, addYears, addDays, todayStr, permutations, combineYear,
    propertyTax, fireTax, compTax, CPT_RULES, acqTaxKind, acqTaxHouseAt, cgtNonHouse, propTaxNonHouse, compTaxLand, HOUSE_KINDS, OTHER_KINDS, kindName, isHouseKind, giftTax, giftDebtGain, giftAcqTax, AS_OF, LAW, SCOPE, cgtSteps, cgtNonHouseSteps, acqSteps, propSteps, cptSteps, giftSteps, stepRows,
    CONST: { HIGH_PRICE, BASIC_DED, GRACE_FROM, GRACE_TO, BRACKETS, PT_BRK, PT_BRK_ONE, CPT_BRK, CPT_BRK3, CPT_FMR, GIFT_BRK, GIFT_DED, FIRST_MAX, FIRST_CAP, FIRST_CAP_SMALL, FIRST_TO, CHECKED: AS_OF } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_TAX = API;
})(typeof self !== 'undefined' ? self : this);
