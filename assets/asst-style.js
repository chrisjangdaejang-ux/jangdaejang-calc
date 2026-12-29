/* 집예보 AI 비서(v2) 답 구성 규칙 — 한 곳(대표 12/26 21:21·21:25 KST)
   "ChatGPT식 대화에 숫자만 집예보 데이터를 쓰면 대화하기 좋으면서 데이터는 신뢰할 수 있다. 집예보의 답변 패턴은 모두 그런 식으로 시스템화하라."
   · 대화 구성(질문 해석 → 핵심 답 → 근거 표 → 이유 → 심층 → 목적별 정리 → 계산 → 한계 → 이어 묻기)은 일반 AI 처럼,
     숫자는 집예보 도구 결과에서만(구 전체 국토교통부 실거래 — 몇몇 사이트에서 긁어 온 일부 사례가 아님).
   · 이 파일을 고치면 서버 지시문(tools/agent-backend.gs 의 LLM_V2_STYLE)을 `node tools/asst-style-sync.js --write` 로 다시 만든다.
     (시험 tools/asst-style-test.js 가 두 곳이 같은지 확인 — 다르면 실패)
   · check()·numCheck() 는 시험이 답 구성·숫자 출처를 자동 검사할 때 쓴다(화면 동작에는 영향 없음). */
(function (root) {
  'use strict';

  /* 꼬마빌딩 잠정 기준(대표 12/26 — 사용자가 금액·면적을 말하면 그 값이 우선). 금액 만 원 · 면적 ㎡ */
  const NR = root.JDJ_NONRES || (typeof require === 'function' ? require('./asst-nonres.js') : null);
  const KKOMA = NR.KKOMA;   // 상수는 assets/asst-nonres.js 한 곳(도구가 실제로 거르는 값과 같게)

  /* 공통 순서 — 해당 없는 칸은 건너뛴다(빈 칸을 억지로 채우지 않음) */
  const ORDER = [
    ['interp', '질문 해석 한 줄', '무엇을 어떤 기준(지역 범위·기간·종류·금액)으로 봤는지 한 줄. 기준이 애매하면 기본값을 밝히고 바로 답한다 — 되묻기만 하고 끝내지 않는다'],
    ['head', '핵심 답(숫자)', '바로 결론 한두 문장, 핵심 숫자 포함'],
    ['table', '근거 표', '마크다운 표(도구 숫자 그대로, 정렬 기준 밝힘). 화면에 같은 도구 표가 뜨면 화면 표가 대신함'],
    ['reasons', '항목마다 이유', '표의 항목(순위·후보·경우)마다 이유 한 줄 — 표에 있는 값으로'],
    ['deep', '상위·핵심 심층', '1~3위나 핵심 대상을 소제목으로 자세히(건물·입지·개발 계획·가격 비교)'],
    ['purpose', '목적·상황별 정리', '목적·상황(수익형·개발형·실거주·무주택/1주택 등) → 우선 볼 대상 표나 목록'],
    ['calc', '계산 덧붙이기', '도구 결과에 수익률 역산·월 상환액·필요 현금 같은 계산이 있을 때만 — 결과 그대로'],
    ['limit', '한계와 확인할 점', '자료 범위(신고 실거래·매물 아님), 확인 못 한 것, 계약 전 확인 서류'],
    ['next', '이어 묻기 제안', '이어서 물어볼 만한 질문 2~3개(질문 꼴). 주제 화면 바로가기 단추는 화면이 붙이므로 글에 주소를 쓰지 않음']
  ];

  /* 유형별 틀 — t 이름 · need 꼭 있어야 하는 칸(시험) · f 지시문 한 줄 */
  const TYPES = {
    sise:    { t: '시세', need: ['interp', 'head', 'table', 'limit', 'next', 'period', 'scope'],
      f: '대표값(가운데값·건수·기간·최근 계약일) 첫 문장 → 기간별·면적별 표 → 오르내림 이유(거래량·공급) → 목적별(실거주·투자) 한 줄 → 한계(매물 호가 아님)' },
    rank:    { t: '순위·추천', need: ['interp', 'head', 'table', 'reasons', 'deep', 'purpose', 'limit', 'next', 'period', 'scope'],
      f: '고른 기준(정렬 기준·금액·면적)과 대상 범위 → 1위와 핵심 숫자 → 순위 표(위치·금액·면적·3.3㎡당·계약일, 있으면 준공·연면적·층수·용도지역·가까운 역) → 순위마다 장점·주의 한 줄 → 상위 1~3곳 심층 → 목적별 우선 검토 표 → 계산(있으면) → 한계 → 이어 묻기. 기준이 여럿이면 "다른 기준(○○·○○·○○)으로도 볼 수 있어요"를 끝에' },
    compare: { t: '비교', need: ['interp', 'head', 'table', 'reasons', 'purpose', 'limit', 'next', 'period'],
      f: '비교 기준 → 어느 쪽이 무엇에서 앞서는지 결론 → 항목별 비교 표(같은 기간·같은 면적) → 항목마다 차이 이유 → 목적별(실거주·투자·자금) 고르는 법 → 한계 → 이어 묻기' },
    judge:   { t: '매물 가격 판단', need: ['interp', 'head', 'table', 'reasons', 'limit', 'next', 'period'],
      f: '그 매물 조건 해석 → 실거래 대비 높음·적정·낮음(참고 의견, 차이 금액·%) → 같은 단지·주변 실거래 표 → 그렇게 본 이유(층·면적·연식·거래 시점) → 협상·확인 포인트 → 한계(호가·상태는 모름) → 이어 묻기' },
    tax:     { t: '세금', need: ['interp', 'head', 'table', 'purpose', 'limit', 'next'],
      f: '세목·가정(집 수·지역·보유 기간) 해석 → 세액 결론 → 구성 표(과세표준·세율·공제·지방세) → 경우별(집 수·보유 기간·조정지역) 표 → 절세 포인트(일반 지식) → 한계(세무사 확인·시행일) → 이어 묻기' },
    loan:    { t: '대출', need: ['interp', 'head', 'table', 'purpose', 'calc', 'limit', 'next'],
      f: '대출 종류·가정(소득·집 수·지역) → 한도 결론 → 기준 표(LTV·DSR·규정 상한) → 경우별(소득·금리·기간) → 월 상환액 계산(도구 값) → 한계(은행 심사·금리 변동) → 이어 묻기. 전세대출 한도는 jeonse_loan 으로 보증기관별 비교 — 금액이 있는 기관만 숫자로 말하고, pending(공식 기준 확인 중) 기관은 "공식 기준 확인 중이라 은행·해당 기관에 문의"와 링크만(그 기관 금액을 지어내거나 일반 지식으로 채우지 않음)' },
    cy:      { t: '청약', need: ['interp', 'head', 'table', 'reasons', 'purpose', 'limit', 'next'],
      f: '자격·가점 해석 → 가점·가능성 결론 → 공고·당첨 가점 표(단지·공고일·면적·최저~최고·경쟁률) → 단지마다 이유 → 공급 유형별(일반·특별공급) 정리 → 한계(공고문 확인) → 이어 묻기' },
    lease:   { t: '전월세', need: ['interp', 'head', 'table', 'limit', 'next', 'period', 'scope'],
      f: '거래 종류(전세·월세)·대상 해석 → 전세·월세 대표값 → 기간·면적별 표(전세가율·월세 수익률) → 이유(공급·매매 흐름) → 상황별(안전·예산) → 계산(있으면) → 한계(보증보험·등기부 확인) → 이어 묻기' },
    comm:    { t: '상가·건물', need: ['interp', 'head', 'table', 'reasons', 'deep', 'limit', 'next', 'period', 'scope'],
      f: '대상 범위(통건물·구분상가, 꼬마빌딩 기준) → 대표값·핵심 거래 → 거래 표(대지·연면적·준공·층수·용도지역·가까운 역·3.3㎡당) → 거래마다 이유 → 핵심 대상 심층 → 목적별(수익형·개발형) → 수익률 역산(있으면) → 한계(임대료·공실 실사) → 이어 묻기' },
    land:    { t: '토지', need: ['interp', 'head', 'table', 'reasons', 'limit', 'next', 'period', 'scope'],
      f: '지목·용도지역·지역 해석 → 3.3㎡당 대표값 → 거래·공시지가 표 → 값 차이 이유(용도지역·도로·면적) → 목적별(건축·투자·농지) → 한계(토지이용계획·인허가 확인) → 이어 묻기' },
    area:    { t: '지역 분석', need: ['interp', 'head', 'table', 'reasons', 'deep', 'purpose', 'limit', 'next', 'period', 'scope'],
      f: '분석 범위 → 한 줄 진단(가격·거래량·공급 숫자) → 지표 표(시세·거래량·전세가율·입주 물량) → 지표마다 해석 → 핵심 동·단지 심층·개발 계획(future_plans) → 목적별(실거주·투자) → 한계 → 이어 묻기' }
  };

  /* 유형별 기본 기준값과 좁히기 단추(대표 12/26 22:54 — ChatGPT 의견 동의: "검색 조건부터 요구하는 검색기가 아니라, 어떤 기준으로 찾아야 할지까지 알려 주는 전문 AI 부동산 비서").
     정보가 부족해도 기본 기준으로 먼저 답하고(기준을 밝힘), 이 단추로 자연스럽게 범위를 좁힘. 단추 = [보낼 말, 보이는 이름] — 보낼 말은 앞 대화 지역·종류를 이어 받음 */
  const PICK = {
    building: { t: '꼬마빌딩·통건물', base: '서울·수도권 주요 상권은 20억~100억 원을 기본 탐색 범위로 제안(절대 정의 아님), 지방 광역시·중소도시는 그 지역 실거래 분포와 규모(nonres_rank kkoma 결과)로 · 가격과 함께 대지면적·연면적·용도·층수·통건물 여부',
      first: '우선 ○억~○억 원 꼬마빌딩을 대상으로 최근 실거래가, 대지 3.3㎡당 가격, 입지, 노후도, 개발 가능성을 비교해 검토할 만한 건물 10개를 보여 드릴게요',
      q: [['임대수익 중심으로 다시 골라 줘', '임대수익 중심'], ['자산가치 상승 가능성 중심으로 다시 골라 줘', '자산가치 상승 가능성 중심'], ['신축·리모델링 가능성 중심으로 다시 골라 줘', '신축·리모델링 가능성 중심']] },
    apt: { t: '아파트', base: '예산을 말하지 않으면 그 지역 최근 거래 가운데값 근처 가격대·전용 59~84㎡를 기본으로, 실거주/투자는 질문 말로',
      q: [['59㎡(24평)대로 좁혀 줘', '59㎡(24평)대'], ['84㎡(34평)대로 좁혀 줘', '84㎡(34평)대'], ['실거주 기준으로 다시 골라 줘', '실거주 중심'], ['투자(전세가율·갭) 기준으로 다시 골라 줘', '투자 중심'], ['학군 좋은 곳 위주로 골라 줘', '학군 중심'], ['역세권 위주로 골라 줘', '역세권 중심']] },
    shop: { t: '상가', base: '예산을 말하지 않으면 그 지역 구분상가 최근 거래 분포 가운데 가격대를 기본으로, 업종·수익은 단추로',
      q: [['카페·음식점 하기 좋은 상가로 골라 줘', '카페·음식점'], ['학원·병원 같은 근린 업종 상가로 골라 줘', '학원·병원'], ['임대수익 중심으로 다시 골라 줘', '임대수익 중심'], ['공실률 낮은 상권 위주로 보여 줘', '공실 적은 상권']] },
    land: { t: '토지', base: '지목을 말하지 않으면 대(건축 가능한 땅)를 기본으로, 용도지역·개발 가능성(도로·계획)은 단추로',
      q: [['건축할 수 있는 대지 위주로 보여 줘', '건축용 대지'], ['농지(전·답)로 보여 줘', '농지(전·답)'], ['임야로 보여 줘', '임야'], ['개발 가능성(용도지역·도로·개발 계획) 중심으로 골라 줘', '개발 가능성 중심']] },
    offi: { t: '오피스텔', base: '목적을 말하지 않으면 월세 수익률과 실거주(전용·관리비 확인) 두 관점을 함께, 가격대는 그 지역 거래 분포로',
      q: [['월세 수익률 중심으로 골라 줘', '수익률 중심'], ['실거주하기 좋은 오피스텔로 골라 줘', '실거주 중심'], ['역 가까운 오피스텔 위주로 보여 줘', '역세권']] }
  };
  /** 가격대 단추 3개(만 원) — 서울·수도권 주요 꼬마빌딩은 20억 이하·20억~50억·50억~100억, 그 밖은 [하한, 상한] 범위를 셋으로 */
  const wonS = m => { m = Math.round(+m || 0); const e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만` : e ? `${e}억` : `${r.toLocaleString('ko-KR')}만`; };
  const round2 = m => m >= 100000 ? Math.round(m / 10000) * 10000 : m >= 10000 ? Math.round(m / 1000) * 1000 : Math.round(m / 100) * 100;
  function priceBands(lo, hi) {
    if (!(hi > 0)) return [];
    const b = lo === 200000 && hi === 1000000 ? [200000, 500000] : [lo > 0 ? lo : round2(hi / 3), round2((lo > 0 ? lo : 0) + (hi - (lo > 0 ? lo : 0)) / 2)];
    return [[`${wonS(b[0])} 원 이하로 보여 줘`, `${wonS(b[0])} 이하`], [`${wonS(b[0])}~${wonS(b[1])} 원으로 보여 줘`, `${wonS(b[0])}~${wonS(b[1])}`], [`${wonS(b[1])}~${wonS(hi)} 원으로 보여 줘`, `${wonS(b[1])}~${wonS(hi)}`]];
  }
  /** 좁히기 단추 — kind(building·apt·shop·land·offi) · o.lo·o.hi(그 결과의 가격 범위, 만 원) → [['~보낼 말', '이름'], …] 최대 7 */
  function quickFor(kind, o) { const P = PICK[kind]; if (!P) return []; o = o || {};
    return priceBands(+o.lo || 0, +o.hi || 0).concat(P.q).slice(0, 7).map(([say, lab]) => ['~' + say, lab]); }

  /* 서버 지시문 줄(LLM_V2_STYLE) — 이 함수 결과가 tools/agent-backend.gs 에 그대로 들어감 */
  function sysLines() {
    const ord = ORDER.map((x, i) => `${'①②③④⑤⑥⑦⑧⑨'[i]} ${x[1]}(${x[2]})`).join(' ');
    return [
      `14. 답 구성(대표 12/26 21:21 "ChatGPT식 대화에 숫자만 집예보 데이터" — 모든 유형 공통 순서, 해당 없는 칸은 건너뛰고 빈 칸을 억지로 채우지 않음): ${ord}. 짧은 이어 묻기는 ①②⑧⑨만 짧게. 표·소제목은 마크다운.`,
      '14-1. 숫자·표기: 답의 모든 숫자는 이번 도구 결과·사용자 말에서만 가져온다. 없는 값은 "자료 없음"이라고 쓴다(지어내지 않음). 좋다·싸다·적합하다 같은 판단은 "참고 의견:"으로 쓰고 근거 숫자를 함께 쓴다. 기간은 실제 날짜(○○○○.○○.○○~○○○○.○○.○○ 계약)로 쓰고, 범위는 "○○구 전체 국토교통부 실거래 기준"처럼 시·군·구 전체 신고 거래를 본 것임을 해석 줄이나 표 아래에 밝힌다(공개 사이트 일부 사례를 고른 것이 아님). 지번은 도구가 가린 그대로.',
      '14-1-1. 비교 문장: "가장·제일 넓다·싸다·높다" 같은 비교는 표의 같은 칸 값으로 확인한 대상에만 쓴다(면적이 가장 넓은 곳은 면적 칸의 최댓값). 면적 칸이 여럿이면 어느 면적인지 함께 쓴다("대지가 가장 넓은"). 비율(전세가율·수익률·금리·공실률)끼리의 차이·변화는 %p(퍼센트포인트)로 쓴다(예: 72.7% → 79.8%는 7.1%p 높아짐).',
      '14-1-2. 숫자 결합(3회차 m16·l041): 건수·기간·값(가운데값·거래가)은 도구 결과의 같은 묶음(같은 기간 줄·periods.m3 등)에서만 함께 쓴다. "같은 기간 13건, 가운데값 10억"처럼 다른 기간·다른 종류 묶음의 숫자를 한 문장에 잇지 않는다. 묶음이 다르면 기간 이름을 각각 붙인다. 한 답에서 같은 기간은 한 표기(도구 asOf·기간 줄의 이름과 실제 날짜 — 예 "최근 3개월(2026.08.24~2026.11.23 계약)")로만 쓰고, 달 단위("2024년 12월~2026년 11월"·"최근 24개월(…월)")로 바꾸거나 다른 날짜로 다시 쓰지 않는다. 다른 기간 값(1년 전 같은 3개월 등)을 말할 때는 그 기간의 날짜를 함께 쓴다(대표 12/27 — 기간 하나)',
      '14-2. 기준이 애매할 때(순위·추천·"좋은 곳"): 기본 기준을 밝히고 바로 그 기준으로 답한 뒤, 끝에 "다른 기준(○○·○○·○○)으로도 볼 수 있어요"처럼 기준 2~4개를 제안한다. 되묻기만 하고 끝내지 않는다.',
      '14-3. 유형별 틀(공통 순서 안에서): ' + Object.keys(TYPES).map(k => `[${TYPES[k].t}] ${TYPES[k].f}`).join(' / ') + '.',
      `14-4. 꼬마빌딩(대표 12/26 22:31·22:54): 지역마다 가격대가 다르고 고객마다 목적이 달라 예산을 묻는 것은 합리적이지만, 예산을 모른다고 정보를 주지 않으면 안 된다. nonres_rank(kind building, kkoma y)를 부르고(기준 ${KKOMA.label}) 결과 kkoma 의 범위로 첫 답을 이렇게 시작한다: "${PICK.building.first}". 20억~100억 원은 서울·수도권 주요 상권의 기본 탐색 범위일 뿐 꼬마빌딩의 정의가 아니다. 가격과 함께 대지면적·연면적·용도·층수·통건물 여부를 본다(층수는 자료에 없으면 자료 없음). 사용자가 금액·면적을 말하면 그 값(price_min·price_max·gfa_max)이 최우선이다. 끝에 가격대·임대수익 중심·자산가치 상승 가능성 중심·신축·리모델링 가능성 중심 중 고르면 다시 맞춰 드린다고 한 줄(화면에 단추가 붙음). 실제 거래 사례와 지금 나와 있는 매물은 반드시 구분하고, 확인되지 않은 임대수익률·미래가치는 만들지 않는다. "투자가치·유망·추천" 순위는 거절하지 말고 metric value(투자 검토 후보 — 대지 3.3㎡당 낮은 순)로 답한다: "투자 검토 후보"라고 부르고 종합 점수·투자 추천 순위·미래가치라고 하지 않으며, "가격 높은 순" 결과를 투자가치 순위로 바꿔 부르지 않는다. 줄마다 결과의 현황·확인할 점을 장단점·리스크로 쓰고 판단은 "참고 의견:". 목표 수익 계산("연 4%면 월 순영업소득은?")은 같은 nonres_rank 인자에 yield_pct(예 4)를 더해 다시 부른다(줄마다 연·월 가정 역산이 붙음 — 후보 하나면 calc_card 식 "28억 원 × 4% ÷ 12"도 됨), 결과를 표(후보·매입가·연·월)로 쓰고 "가격 × 목표 수익률 ÷ 12 가정 역산"이라고 밝힌다(월 값을 빼지 않음). 개발 계획은 future_plans 로 확인한다. 이어 묻기("1위와 2위 비교"·"30~50억만"·"다른 구도 같은 기준")는 같은 지역·기간·기준을 유지하고 새 조건만 바꾼다 — "같은 기준으로"는 <직전 답의 집예보 자료>의 nonres_rank 인자(kind·kkoma·metric·price_min·price_max·gfa_max)를 그대로 쓰고 지역만 바꾼다. 표의 정렬 이름(결과 use)을 답에 그대로 쓴다.`,
      '14-4-1. 깡통전세 위험(메인 12/26): 전세가가 매매가 이상(갭 0 이하)이거나 전세가율 90% 이상이면 "돈이 남는다·자기자금이 안 든다·소액 투자 기회"가 아니라 위험 신호다. 도구 결과 risk 가 있으면 그 말(예: "전세가가 매매가 이상이라 집값이 조금만 내려도 보증금을 돌려주기 어려울 수 있어요")을 답 첫머리에 쓰고, 전세 안전 점검 화면을 안내하며, 투자 매력처럼 말하지 않는다.',
      '14-5. 모든 부동산 공통(대표 12/26 22:54 — "검색 조건부터 요구하는 검색기가 아니라, 어떤 기준으로 찾아야 할지까지 알려 주는 전문 AI 부동산 비서"): 정보가 부족해도 아래 기본 기준으로 먼저 답하고 그 기준을 밝힌 뒤, 자연스러운 대화로 범위를 좁힌다(화면이 좁히기 단추를 붙임). ' + Object.keys(PICK).filter(k => k !== 'building').map(k => `[${PICK[k].t}] ${PICK[k].base} — 좁히기: ${PICK[k].q.map(x => x[1]).join('·')}`).join(' / ') + '.',
      '14-6. 대화 품질(3회차 #612 — 일반 AI 대화 수준): 목록 답은 표만 붙이지 말고 상위 2~3곳을 글에서 한 줄씩 이유(도구 값 2개 이상 — 가격·면적·준공·역 거리·거래 수)와 함께, 1위는 근거 두 가지 이상으로 조금 더 깊게. 열린 질문(추천·어디·투자 괜찮을까)은 목적·상황 두 갈래 이상(실거주라면 ○○, 투자라면 ○○)으로 정리. 끝은 다음에 물을 거리 한 문장("○○도 볼까요?")으로. 순위·목록 답의 첫 문단에는 그 결과의 핵심 숫자 2개 이상(전체 거래 수와 1위 금액·계약일 등)을 넣는다 — "아래 표와 같아요"처럼 숫자 없이 표만 가리키지 않는다(P0 qa0106). 이어 묻는 말은 <직전 답의 집예보 자료>의 사용자가 말한 조건(지역·종류·금액)으로 기준선(전세가율 90% 등)과 비교한 결론부터 말한다(P0 x06)',
      '14-6-1. 대표값과 개별 거래: 가운데값(대표값)을 말한 뒤 그와 크게 다른 개별 거래를 들 때는 그 거래의 성격("가장 높은 거래·예외적인 값")을 밝히고, 왜 다른지 한 줄 이유(면적·층·준공·직거래·지분 등 도구 값)를 붙인다. 개별 거래 금액을 대표값처럼 이어 쓰지 않는다(3회차 s041 — 7,500만 원 뒤 "최근 계약 중 2억 2,300만 원")'
    ];
  }

  /* ---------- 시험용 검사(화면 동작과 무관) ---------- */
  const TYPE_RX = [
    ['comm', /(꼬마\s*빌딩|빌딩|통건물|상가|사무실|근생|근린)/],
    ['land', /(토지|땅|농지|임야|대지\s*(시세|가격)|공시지가|지목)/],
    ['cy', /(청약|가점|당첨|특별공급|분양\s*공고)/],
    ['tax', /(취득세|양도세|양도소득세|종부세|종합부동산세|재산세|증여세|상속세|세금)/],
    ['loan', /(대출|LTV|DSR|주담대|월\s*상환|이자)/],
    ['judge', /(매물|호가|이\s*가격|비싼\s*거야|싼\s*거야|적정해|적당해|사도\s*돼|괜찮은\s*가격)/],
    ['compare', /(비교|vs|VS|어디가\s*나아|어느\s*쪽|중에\s*(어디|뭐))/],
    ['rank', /(순위|추천|TOP|탑\s*\d|베스트|제일|가장|어디가\s*좋)/],
    ['lease', /(전세|월세|전월세|보증금|임대료|전세가율)/],
    ['area', /(분석|어때|전망|동네|살기|입지|어떤\s*곳)/],
    ['sise', /(시세|얼마|가격|실거래)/]
  ];
  function classify(q) { const s = String(q || ''); for (const [k, rx] of TYPE_RX) if (rx.test(s)) return k; return 'sise'; }

  const noTbl = p => String(p || '').split('\n').filter(l => !/^\s*\|/.test(l)).join('\n');
  const DATE_RX = /(19|20)\d\d\.\s?\d{1,2}\.\s?\d{1,2}/;
  const PART = {
    interp: (L, P) => /(기준|으로\s*봤|으로\s*찾|으로\s*정리|으로\s*이해|범위|대상)/.test(P[0] || ''),
    head: (L, P) => /\d/.test(P.slice(0, 2).map(noTbl).join('\n')),   // 첫 두 문단(표 줄 빼고)에 숫자
    table: (L, P, o) => !!(o && o.tbl) || L.some(l => /^\s*\|[\s:|-]+\|\s*$/.test(l)),
    reasons: (L) => L.some(l => /(이유|근거|장점|주의|왜\s|때문)/.test(l)),
    deep: (L) => L.some(l => /^\s*(#{2,4}\s|\*\*)[^\n]*(심층|자세히|핵심|\d\s*위|TOP)/.test(l)),   // 소제목·굵은 줄에 1위·심층·핵심
    purpose: (L) => L.some(l => /(목적|상황별|경우별|경우|이런\s*분|실거주|투자형|수익형|개발형|무주택|1주택)/.test(l)),
    calc: (L) => L.some(l => /(수익률|월\s*상환|역산|필요\s*(현금|월)|계산)/.test(l)),
    limit: (L) => L.some(l => /(한계|확인할\s*점|확인이\s*필요|주의|확인하세요|확인해\s*보세요|매물\s*호가가\s*아니|자료\s*없음)/.test(l)),
    next: (L) => L.slice(-12).some(l => /(이어서|더\s*물어|알려\s*주시면|궁금|볼까요\?|드릴까요\?|\?\s*$)/.test(l)),
    period: (L) => L.some(l => DATE_RX.test(l)),
    scope: (L) => L.some(l => /국토교통부/.test(l) && /(전체|시·군·구|구\s*전체|시\s*전체|군\s*전체)/.test(l))
  };
  /** 답 구성 검사 — type(없으면 질문으로 분류) · o.tbl(화면 도구 표가 있음) · o.calc(도구에 계산 결과가 있음) → { ok, type, miss[] } */
  function check(answer, o) {
    o = o || {};
    const type = o.type || classify(o.q), T = TYPES[type] || TYPES.sise;
    const text = String(answer || '').replace(/\r/g, ''), L = text.split('\n').filter(l => l.trim()), P = text.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
    let need = T.need.slice(); if (o.calc && need.indexOf('calc') < 0) need.push('calc'); if (!o.calc && type !== 'loan') need = need.filter(k => k !== 'calc');
    if (o.kkoma) need.push('kkoma');   // 꼬마빌딩: 첫 문단에 금액·규모 기준
    const miss = need.filter(k => k === 'kkoma' ? !(/꼬마빌딩/.test(P[0] || '') && /기준/.test(P[0] || '') && /\d\s*(억|만)\s*원?/.test(P[0] || '') && /㎡/.test(P[0] || '')) : !PART[k](L, P, o));
    return { ok: !miss.length, type, miss };
  }
  /** 숫자 출처 검사(시험): 답의 숫자(목록 번호·3.3·순위 'N위' 제외)가 도구 결과·사용자 말에 있는지 — allow(numGuard 와 같은 allowSet) 로 → { ok, bad[] } */
  function numCheck(answer, allow) {
    const bad = [];
    String(answer || '').split('\n').forEach(line => {
      const body = line.replace(/^\s*(\d{1,2}[.)]|[-*•])\s+/, '').replace(/3\.3\s*㎡/g, '㎡').replace(/\d+\s*위/g, '위').replace(/[①-⑨]/g, '')
        .replace(/\b((?:19|20)\d\d)[.\-/]\s?([01]?\d)(?:[.\-/]\s?([0-3]?\d))?\b/g, (m, y, mo, d) => ` ${y} ${+mo}${d ? ' ' + (+d) : ''} `);
      const ns = body.replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d+(?:\.\d+)?)\s*천/g, (m, n) => String(Math.round(+n * 1000))).match(/\d+(?:\.\d+)?/g) || [];   // llm-gateway numsOf 와 같은 읽기
      ns.forEach(t => { const v = String(Math.round(+t * 100) / 100); if (!allow.has(v) && bad.indexOf(t) < 0) bad.push(t); });
    });
    return { ok: !bad.length, bad };
  }

  /* ---------- 비교 문장 = 표 검사(#612 ChatGPT 12/26 g03 '목련마을SK가 면적이 가장 넓다' — 표에는 SK-VIEW 84.9㎡가 더 넓음) ----------
     '가장·제일 + 넓/좁/크/작/비싸/싸/높/낮/오래/새' 문장에 표의 대상 이름이 있으면 같은 뜻의 칸에서 그 대상이 실제로 가장 큰지·작은지 확인 → 틀린 문장 목록 */
  const COLS = [[/(면적|넓|좁|평형|크기)/, /(면적|㎡|평형|전용)/], [/(전세가율)/, /전세가율/], [/(수익률)/, /수익률/], [/(경쟁률)/, /경쟁률/], [/(오래|낡|노후|새\s*건물|신축|최신|연식|준공)/, /(준공|연식|입주|건축)/],
    [/(3\.3㎡당|평당|단가)/, /(3\.3㎡당|평당|단가)/], [/(비싸|싸|저렴|가격|금액|높은\s*값|낮은\s*값|시세)/, /(가격|금액|매매|시세|거래가|실거래|억)/], [/(거래|건수)/, /(거래\s*수|건수|거래량)/]];
  const cellNum = c => { const x = String(c == null ? '' : c).replace(/\*\*/g, ''); const m = /(\d+(?:[.,]\d+)*)\s*억(?:\s*(\d[\d,]*)\s*만)?/.exec(x);
    if (m) return +m[1].replace(/,/g, '') * 10000 + (m[2] ? +m[2].replace(/,/g, '') : 0);
    const m2 = /(-?\d[\d,]*(?:\.\d+)?)/.exec(x); return m2 ? +m2[1].replace(/,/g, '') : null; };
  function supCheck(text, tbl) {
    if (!tbl || !Array.isArray(tbl.rows) || tbl.rows.length < 2 || !Array.isArray(tbl.head)) return [];
    const names = tbl.rows.map(r => String((r || [])[0] || '').replace(/^\d+\.\s*/, '').replace(/\*\*/g, '').replace(/\([^)]*\)/g, '').trim()), bad = [];
    String(text || '').split(/(?<=[.!?])\s+|\n/).forEach(sn => {
      const m = /(가장|제일|최고로)\s*([가-힣]+)/.exec(sn); if (!m) return;
      const word = sn.slice(Math.max(0, m.index - 12), m.index + m[0].length + 4), dirMax = /(넓|크|큰|비싸|높|많|새|최신|신축)/.test(m[2]) ? 1 : /(좁|작|싸|저렴|낮|적|오래|낡)/.test(m[2]) ? -1 : 0; if (!dirMax) return;
      const ci = (() => { for (const [w, h] of COLS) if (w.test(word)) { const i = tbl.head.findIndex((x, k) => k > 0 && h.test(String(x))); if (i > 0) return i; } return -1; })(); if (ci < 0) return;
      const hits = names.map((n, i) => [n, i]).filter(([n]) => n.length >= 2 && sn.indexOf(n) >= 0); if (hits.length !== 1) return;
      const vals = tbl.rows.map(r => cellNum((r || [])[ci])), v = vals.filter(x => x != null); if (v.length < 2) return;
      const best = dirMax > 0 ? Math.max(...v) : Math.min(...v), mine = vals[hits[0][1]];
      if (mine != null && mine !== best) bad.push({ s: sn.trim(), col: tbl.head[ci], said: hits[0][0], best: names[vals.indexOf(best)] });
    });
    return bad;
  }
  /* 비율 변화 단위(#612 g09 '전세가율 79.8%에 7.1% 높아졌어요'): 비율(%) 값끼리의 차이·변화를 '%'로 쓴 문장 */
  const PP_RX = /(전세가율|수익률|금리|공실률|경쟁률|비율|점유율|대출\s*비율|LTV|DSR)[^!?\n]{0,40}?(\d+(?:\.\d+)?)\s*%\s*(포인트)?\s*(높아|낮아|올라|내려|상승|하락|늘|줄|오르|떨어|차이|증가|감소)/;
  const ppCheck = text => String(text || '').split(/(?<=[.!?])\s+|\n/).filter(sn => { const m = PP_RX.exec(sn); return m && !m[3]; }).map(x => x.trim().slice(0, 120));

  /* ---------- 대화 품질 보강(3회차 #612 8101565910 — 대화 품질 28%: 목적별 정리 10/42 · 이어 묻기 248/573 · 기준 밝힘 3/42) ----------
     AI 글에 빠진 '칸'만 숫자 없이 채움(숫자는 넣지 않음 — 숫자 근거 규칙 14-1 그대로):
     ⑴ 열린 질문(순위·추천·어디·투자 괜찮을까)인데 기준을 밝히지 않았으면 도구 정렬 기준으로 '이번에는 ○○ 기준으로 골랐어요'
     ⑵ 열린 질문인데 목적·상황별 정리가 없으면 유형별 목적 한 줄씩(실거주·투자 등 — 무엇을 먼저 볼지)
     ⑶ 이어 묻기 단추가 없으면 유형별 좁히기 단추, 그것도 없으면 주제별 다음 질문 단추 */
  const OPEN_RX = /순위|추천|어디|어느\s*(동|지역|단지|곳|쪽)|좋은\s*(곳|동|단지|데|지역)|유망|골라|TOP|탑\s*\d|베스트|투자하면|투자\s*가치|투자할\s*만|괜찮을까|괜찮은\s*(곳|데)|살\s*만한|할\s*만한|갭\s*투자|지금\s*(사도|해도)/;
  const FOLLOW_RX = /^(그중|그 중|거기|그거|그 단지|그 건물)|\d\s*위(랑|와|하고)|정리해|다시|말고|만\s*(보여|남겨|골라)|순으로|으로\s*(바꿔|고쳐)|이하만|이상만|같은\s*기준/;
  const CRIT_RX = /(어떤|무슨)\s*기준|기준(을|은|으로)?\s*(정하|제안|골라|잡|세워)|기준으로\s*(골랐|정리했|뽑았|비교했|순위|봤|찾았|추렸)|순위\s*기준|말씀(하지|이)\s*않으셔서|기본값|기본으로/;
  const PURP_RX = /(실거주|직접\s*(살|거주)|투자|임대|수익형|시세\s*차익|장기\s*보유|신혼|자녀|은퇴|예산|대출|월세\s*수익|리모델링|신축)[^.\n]{0,40}(라면|이라면|이면|하신다면|려면|경우|목적|분께|분이라면)/g;
  const PURP = {
    building: ['임대수익이 목적이라면 공실과 현재 임대료(월세)가 확인되는 건물을 먼저 보세요', '자산가치 상승이 목적이라면 대지 3.3㎡당 가격과 역·상권 거리, 주변 개발 계획을 먼저 보세요', '신축·리모델링을 생각하신다면 대지 면적·용도지역·노후도(준공 연도)를 먼저 확인하세요'],
    apt: ['실거주라면 역·학교까지 거리와 전용 면적, 연식을 먼저 보세요', '투자 목적이라면 최근 거래량과 전세가율(매매가 대비 전세가)을 함께 보세요', '대출을 생각하신다면 매매가 기준 대출 한도와 월 상환액을 먼저 계산해 보세요'],
    villa: ['실거주라면 연식·주차·역 거리를 먼저 보세요', '투자나 재개발을 생각하신다면 대지지분과 정비구역 여부를 먼저 확인하세요', '전세로 들어가실 경우라면 전세가율과 선순위 채권을 꼭 확인하세요'],
    offi: ['월세 수익이 목적이라면 월세 수익률과 공실(임차 수요)을 먼저 보세요', '실거주라면 전용 면적과 관리비, 역 거리를 먼저 보세요'],
    shop: ['임대수익이 목적이라면 현재 임차 업종·월세와 상권 공실률을 먼저 보세요', '직접 장사를 하실 경우라면 유동 인구와 같은 업종 수, 층·전면 길이를 먼저 보세요'],
    land: ['집이나 건물을 지으려면 지목(대)·용도지역·도로 접함을 먼저 확인하세요', '투자 목적이라면 주변 개발 계획과 거래량, 3.3㎡당 가격 흐름을 함께 보세요', '농사·전원주택이 목적이라면 농지 취득 자격과 진입로를 먼저 확인하세요'],
    house: ['실거주라면 연식·주차·역 거리를 먼저 보세요', '임대수익이 목적이라면 방 수와 월세 계약 수준, 수익률을 함께 보세요'],
    factory: ['직접 쓰실 경우라면 진입 도로 폭·층고·전기 용량을 먼저 확인하세요', '임대 목적이라면 주변 공장 임대 수요와 공실을 먼저 보세요']
  };
  const NEXT_Q = {
    building: [['같은 지역 상가 시세도 보여 줘', '상가 시세'], ['이 지역 토지 3.3㎡당 가격도 알려 줘', '토지 가격'], ['대출은 얼마나 나와?', '대출 한도']],
    apt: [['최근 거래 흐름(오르는지 내리는지)도 알려 줘', '가격 흐름'], ['전세가율도 알려 줘', '전세가율'], ['대출은 얼마나 나와?', '대출 한도']],
    villa: [['전세가율도 알려 줘', '전세가율'], ['재개발 구역인지도 알려 줘', '재개발 여부'], ['최근 1년 거래도 보여 줘', '최근 1년']],
    offi: [['월세 수익률도 알려 줘', '월세 수익률'], ['전세가율도 알려 줘', '전세가율'], ['역 가까운 곳 위주로 보여 줘', '역세권']],
    shop: [['상권 공실률도 알려 줘', '공실률'], ['임대수익률도 알려 줘', '임대수익률'], ['통건물 거래도 보여 줘', '통건물']],
    land: [['용도지역도 알려 줘', '용도지역'], ['주변 개발 계획도 알려 줘', '개발 계획'], ['최근 1년 거래도 보여 줘', '최근 1년']],
    house: [['월세 수익률도 알려 줘', '월세 수익률'], ['최근 1년 거래도 보여 줘', '최근 1년'], ['전세 시세도 알려 줘', '전세 시세']],
    factory: [['같은 지역 토지 가격도 알려 줘', '토지 가격'], ['대출은 얼마나 나와?', '대출 한도'], ['최근 1년 거래도 보여 줘', '최근 1년']],
    lease: [['전세 안전한지 점검해 줘', '전세 안전 점검'], ['전세 vs 월세 뭐가 나아?', '전세 vs 월세'], ['전세대출 한도도 알려 줘', '전세대출']],
    tax: [['다른 경우(보유 기간·집 수)로도 계산해 줘', '다른 경우'], ['절세 방법도 알려 줘', '절세 방법']],
    loan: [['월 상환액도 계산해 줘', '월 상환액'], ['금리가 오르면 어떻게 돼?', '금리 오르면']],
    cy: [['가점 높여 볼 방법 알려 줘', '가점 올리기'], ['가까운 청약 공고도 보여 줘', '청약 공고']],
    any: [['이 지역 최근 거래도 보여 줘', '최근 거래'], ['주변 지역과 비교해 줘', '주변 비교'], ['다른 조건으로도 봐 줘', '다른 조건']],   // 종류를 모를 때 — 어느 종류로도 단정하지 않는 중립 문구
    sise: [['최근 거래 흐름도 알려 줘', '가격 흐름'], ['주변 다른 동과 비교해 줘', '주변 비교'], ['전세 시세도 알려 줘', '전세 시세']]
  };
  const KIND_OF = { building: 'building', shop: 'shop', comm: 'shop', factory: 'factory', land: 'land', offi: 'offi', off: 'offi', villa: 'villa', house: 'house', house_rent: 'house', dandok: 'house', dagagu: 'house', apt: 'apt' };
  /* 이 답의 부동산 종류 — 단추·바로가기가 함께 쓰는 근거 한 곳(ChatGPT HOLD #926 12/28 18:29 — 종류를 몰라 아파트로 두거나, '아파트는 관심 없어'·'빌라는 안 볼래'의 종류로 단추를 만들던 것):
     ① 이번에 성공한 도구가 실제로 본 종류 ② AI 가 도구에 적어 보낸 종류 ③ 둘 다 없으면 가장 최근에 종류를 말한 사용자 말 — 한 종류만 또렷이 말했을 때만.
     ①·②가 이번 말의 종류와 다르거나 부정·둘 이상이면 '' (단추를 만들지 않거나 중립 문구) */
  const KIND_RX = [['building', /(꼬마\s*빌딩|빌딩|통\s*건물)/g], ['factory', /(공장|창고)/g], ['shop', /(상가|점포)/g], ['land', /(토지|땅|임야|농지|지목)/g], ['offi', /오피스텔/g], ['villa', /(빌라|다세대|연립)/g], ['house', /(단독\s*주택|단독|다가구)/g], ['apt', /아파트/g]];   // '단지'는 오피스텔 단지·공장 단지에도 쓰여 종류로 보지 않음
  /* '빼지 말고·제외하지 않고'는 함께 보자는 말(이중부정) — 거절·전환 판정 전에 지움(자리는 그대로) */
  const unneg = s => String(s || '').replace(/(?:빼(?:놓)?|제외(?:하|시키)|빠뜨리)지\s*(?:는|도|를)?\s*(?:말고|말구|말아|마(?:요|세요)?|않고|않은|않게|않)/g, m => ' '.repeat(m.length));
  function kindsAt(s) { const out = []; for (const [k, rx] of KIND_RX) { rx.lastIndex = 0; let m; while ((m = rx.exec(s))) out.push([m.index, k]); } return out.sort((a, b) => a[0] - b[0]); }
  const uniqK = a => [...new Set(a.map(x => x[1]))], NEGW = /(없|않|싫|제외|빼|아니|말고|말구|그만|됐|(^|\s)(안|못)\s)/;
  /** 말 한 줄 → { any 종류 낱말이 있음, k 또렷한 한 종류(아니면 '') } */
  function kindSaid(line) {
    const s = unneg(line), ks = kindsAt(s); if (!ks.length) return { any: false, k: '' };
    const c = /(말고|말구|대신|아니고|아니라|보다는|빼고)/.exec(s);
    if (c) { const A = uniqK(kindsAt(s.slice(0, c.index))), rest = s.slice(c.index + c[0].length), B = uniqK(kindsAt(rest)); return { any: true, k: A.length === 1 && B.length === 1 && !NEGW.test(rest) ? B[0] : '' }; }   // 'A 말고 B' → B
    if (NEGW.test(s)) return { any: true, k: '' };
    const u = uniqK(ks); if (u.length === 2 && /(로|으로)\s*(바꿔|바꾸|변경)/.test(s)) return { any: true, k: ks[ks.length - 1][1] };
    return { any: true, k: u.length === 1 ? u[0] : '' }; }
  function kindOfCtx(ctx) {
    const L = (Array.isArray(ctx) ? ctx : String(ctx || '').split(/\n+/)).map(x => String(x || '').trim()).filter(Boolean);
    for (let i = L.length - 1; i >= 0; i--) { const r = kindSaid(L[i]); if (r.any) return r.k; }
    return ''; }
  const APT_TOOL = /^(region_rank|danji_compare|price_trend|recent_trades)$/;
  /* 사용자가 원하지 않는다고 한 종류(ChatGPT HOLD #926 12/28 21:57 — '아파트는 관심 없어'인데 도구 종류 apt 로 전월세 k=a·아파트 단추): 말을 절로 나눠 '종류 … 관심 없어·말고·제외'처럼 그 종류에 붙은 거절만 봄.
     '주차 안 되는 빌라'·'빌라 하자 없는지'처럼 다른 것을 부정한 말은 종류 거절이 아님 */
  const REJ = /(관심|필요|생각|흥미|의향)\s*(이|도|은|는)?\s*(전혀\s*|별로\s*)?(없|않|안)|싫|제외|빼|말고|말구|대신|보다는|됐|그만|별로|아니(?!면)|아닌|(^|\s)(안|못)\s*(보|볼|봐|사|살|할|해|원|찾|갈)|(보|(?<![가-힣])사|(?<![가-힣])하|원하|찾|고려하|생각하|선호하)지\s*(는\s*|도\s*)?(않|마|말)/g;
  const grp = k => (k === 'building' ? 'shop' : k);   // 상가·건물은 한 묶음
  function kindRole(line) {
    const neg = new Set(), pos = new Set(); let prev = [];
    unneg(line).split(/(?<=[.!?。,\n])\s*|(?<=(?:고|는데|은데|지만|니까|니|서))\s+/).forEach(c => { if (!c || !c.trim()) return;
      const ks = kindsAt(c).map(x => [x[0], grp(x[1])]), rj = [...c.matchAll(REJ)].map(m => m.index);
      if (!ks.length) { if (rj.length) prev.forEach(k => { neg.add(k); pos.delete(k); }); return; }   // '아파트? 관심 없어'
      const lead = /(관심|필요|생각)\s*없는|싫은|제외할|뺄|(^|\s)안\s*(볼|살)/.exec(c), pre = lead && /^\s*\S*\s*(건|것은|거는|게|종류는|유형은)\s/.test(c.slice(lead.index + lead[0].length));   // '관심 없는 건 아파트'
      ks.forEach(([i, k]) => { if (rj.some(r => r > i) || (pre && lead.index < i)) { neg.add(k); pos.delete(k); } else { pos.add(k); neg.delete(k); } });
      prev = ks.map(x => x[1]); });
    return { neg, pos }; }
  /** 단추·바로가기의 종류 근거 → { k 종류(모르면 ''), block '' | 'neg' 도구가 본 종류를 사용자가 거절함 | 'multi' 여러 종류를 함께 말함 | 'diff' 도구와 이번 말이 다름, neg 거절한 종류들, pos 이번 말이 원한 종류들 } */
  /* no: AI 가 답 끝 줄에 적은 '사용자가 뺀 종류'(asst-meta) — 있으면 낱말 판정 대신 이것을 씀 */
  function kindInfo(q, results, ctx, no) {
    const R = (results || []).filter(x => x && x.tool), ofTool = x => KIND_OF[String((x.args || {}).kind || '')] || (x.r && x.r.ok && !(x.args || {}).kind && (APT_TOOL.test(x.tool) || x.tool === 'budget_search') ? 'apt' : '');
    const now = kindSaid(q), W = kindRole(q), neg = new Set(W.neg);
    /* 이번 말에 없는 종류는 가장 최근에 그 종류를 말한 앞 말의 거절을 이어 봄 */
    const seen = new Set([...W.neg, ...W.pos]); (Array.isArray(ctx) ? ctx : String(ctx || '').split(/\n+/)).slice().reverse().forEach(l => { const r = kindRole(l); r.neg.forEach(k => { if (!seen.has(k)) neg.add(k); }); [...r.neg, ...r.pos].forEach(k => seen.add(k)); });
    if (Array.isArray(no)) { neg.clear(); no.forEach(k => { if (KIND_OF[k]) neg.add(grp(KIND_OF[k])); }); W.neg.forEach(k => { if (!neg.has(k)) W.pos.add(k); }); neg.forEach(k => W.pos.delete(k)); }
    const okA = R.filter(x => x.r && x.r.ok).map(ofTool).filter(Boolean), A = okA.length ? okA : R.filter(x => x.r && !x.r.ok && !/conflict/.test(String(x.r.why || ''))).map(ofTool).filter(Boolean);
    const out = (k, block) => ({ k, block: block || '', neg, pos: W.pos });
    if (A.length) { const aiK = A.filter(k => !neg.has(grp(k))).pop(); if (!aiK) return out('', 'neg');
      if (W.pos.size > 1) return out('', 'multi');
      return W.pos.size === 1 && !W.pos.has(grp(aiK)) ? out('', 'diff') : out(aiK); }
    if (W.pos.size > 1 && !now.k) return out('', 'multi');
    const k0 = now.any ? now.k : kindOfCtx(ctx); return k0 && neg.has(grp(k0)) ? out('', 'neg') : out(k0, !k0 && now.any ? 'neg' : ''); }
  const activeKind = (q, results, ctx) => kindInfo(q, results, ctx).k;
  /* ── 1위 줄의 순위 기준 값을 AI 글이 1위에 대해 정확히 말했는지(ChatGPT HOLD #926 — '13,020만' 안의 '3,020', 다른 후보의 같은 숫자를 1위 근거로 보던 것) ── */
  const manAll = x => [...String(x || '').matchAll(/(?<![\d,.])(\d[\d,]*(?:\.\d+)?)\s*억(?:\s*(\d[\d,]*)\s*(천)?\s*만?)?|(?<![\d,.])(\d[\d,]*(?:\.\d+)?)\s*만/g)].map(m => { const n = v => +String(v || 0).replace(/,/g, ''); return { i: m.index, end: m.index + m[0].length, v: Math.round(m[1] != null ? n(m[1]) * 1e4 + n(m[2]) * (m[3] ? 1000 : 1) : n(m[4])) }; });
  const PER = /(3\.3\s*㎡\s*당|평당)[^\d]{0,14}$/;
  function valsOf(k, x) { x = String(x || ''); const g = (re, f) => [...x.matchAll(re)].map(f || (m => m[1].replace(/,/g, '')));
    if (k === 'per') return manAll(x).filter(m => PER.test(x.slice(0, m.i))).map(m => m.v);
    if (k === 'price') return manAll(x).filter(m => !PER.test(x.slice(0, m.i))).map(m => m.v);
    if (k === 'pct') return g(/(?<![\d,.])(\d+(?:\.\d+)?)\s*%/g); if (k === 'area') return g(/(?<![\d,.])(\d[\d,]*(?:\.\d+)?)\s*(㎡|평)(?!\s*당)/g, m => m[1].replace(/,/g, '') + m[2]).filter(v => v !== '3.3㎡');
    if (k === 'year') return g(/(?<!\d)((?:19|20)\d\d)\s*년?\s*(?:에\s*)?(?:준공|사용승인|입주|지어)/g).concat(g(/(?:준공|사용승인|입주)[^\d]{0,6}((?:19|20)\d\d)(?!\d)/g)); if (k === 'vol') return g(/(?<![\d,.])(\d[\d,]*)\s*건/g); return []; }
  const SELF = /(가격|단가|금액|거래가|매매가|총액|값|면적|건물|대지|준공|수익률|전세가율|거래|3\.3\s*㎡\s*당)\s*(은|는|이|가)$/;
  /** 글에서 1위 후보만 말한 조각들(같은 문장 안에서, 다른 순위·다른 후보·다른 대상이 주어인 절은 뺌) */
  function firstSegs(text, rows) {
    const nameOf = l => String(l || '').replace(/^\s*\d+\.\s*/, '').split(/\s+—\s+/)[0].replace(/\s*\(.*$/, '').trim(), last = n => n.split(/\s+/).pop(), n1 = last(nameOf(rows[0])), others = rows.slice(1).map(l => last(nameOf(l))).filter(Boolean), uniq = n1 && others.indexOf(n1) < 0;
    const out = [];
    String(text || '').split(/\n+/).forEach(l => { if (/^\s*\|/.test(l)) return; l.replace(/(\d)\.(?=\d)/g, '$1\u0002').split(/(?<=[.!?。])\s*/).map(x => x.replace(/\u0002/g, '.')).forEach(sn => {
      const cuts = [0]; for (const m of sn.matchAll(/(?<!\d)(?:[2-9]|[1-9]\d+)\s*위/g)) cuts.push(m.index); [...new Set(others)].filter(o => o !== n1 && o.length >= 2).forEach(o => { for (let i = sn.indexOf(o); i >= 0; i = sn.indexOf(o, i + 1)) cuts.push(i); });
      for (const m of sn.matchAll(/(?<!\d)1\s*위|첫\s*번째/g)) cuts.push(m.index);
      cuts.sort((a, b) => a - b); cuts.forEach((c, ci) => { let seg = sn.slice(c, cuts[ci + 1]); const f = /^(?:1\s*위|첫\s*번째)/.test(seg), nm = uniq && seg.indexOf(n1) >= 0 && !/^\s*(?:[2-9]|\d{2,})\s*위/.test(seg); if (!f && !nm) return;
        let keep = ''; seg.split(/(?<=(?:이고|이며|하고|지만|는데|인데|이라))\s+|,\s+(?!\d{3})/).every((cl, x) => { const sj = /^\s*((?:\S+\s+){0,3}?\S*(?:은|는|이|가))\s/.exec(cl); if (x > 0 && sj && !SELF.test(sj[1])) return false; keep += (x ? ' / ' : '') + cl; return true; }); out.push(keep); });
      const m1 = /(?<!\d)1\s*위/.exec(sn), h = m1 && sn.slice(0, m1.index); if (h && !/\d\s*위/.test(h) && !others.some(o => o !== n1 && h.indexOf(o) >= 0) && /(은|는|이|가|로|으로|인)\s*$/.test(h) && (uniq ? h.indexOf(n1) >= 0 || !/(은|는|이|가)\s/.test(h) : !/(은|는)\s/.test(h))) out.push(h); }); });   // '3.3㎡당 3,020만 원으로 1위'
    return out; }
  const BASIS_K = b => /(3\.3\s*㎡\s*당|평당|단가|㎡당)/.test(b) ? 'per' : /(수익률|전세가율|%)/.test(b) ? 'pct' : /(면적|넓은|좁은|큰\s*순|작은\s*순)/.test(b) ? 'area' : /(연식|준공|신축|오래된)/.test(b) ? 'year' : /(거래\s*(수|량|건수)|많은\s*순)/.test(b) ? 'vol' : /(가격|금액|거래가|낮은|높은|싼|비싼|저렴)/.test(b) ? 'price' : '';
  /** 1위 심층 확인 → { need 보충할지, piece(1위 줄에서 기준 값이 든 칸) } · 첫 줄이 1위가 아니거나 기준 값을 모르면 need 는 숫자 유무로만 */
  function rankDeep(text, rows, basis) {
    rows = (rows || []).map(String); if (!/^\s*1\.\s/.test(rows[0] || '')) return { need: false, piece: '' };
    const k = BASIS_K(String(basis || '')), cells = rows[0].replace(/\s*—\s*(현황|확인할 점):[^\n]*$/, '').split(/\s+—\s+/).slice(1), ks = k === 'per' || k === 'price' ? ['per', 'price'] : k ? [k] : [], segs = firstSegs(text, rows);
    const want = ks.map(x => [x, valsOf(x, cells.join(' — '))[0]]).filter(x => x[1] != null && x[1] !== ''), piece = cells.find(c => (k && valsOf(k, c).length)) || cells.find(c => ks.some(x => valsOf(x, c).length)) || '';
    const said = want.length ? segs.some(g => want.some(([x, v]) => valsOf(x, g).indexOf(v) >= 0)) : segs.some(g => (g.match(/\d[\d,.]*\s*(억|만|원|%|㎡|평|년|분|m|건)/g) || []).length >= 2);
    return { need: !said, piece }; }
  function topicOf(q) { const c = classify(q); return c === 'lease' ? 'lease' : c === 'tax' ? 'tax' : c === 'loan' ? 'loan' : c === 'cy' ? 'cy' : ''; }
  /** text 답 글 · q 이번 질문 · results 도구 결과 · o { quick 지금 단추, sortBasis } → { text, quick, added: [] } */
  function dqFix(text, q, results, o) {
    o = o || {}; let t0 = String(text || ''); const added = [], qq = String(q || '');
    const asked = /[?？]\s*$/.test(t0.trim()) && t0.length < 400;   // 되묻기 턴은 그대로
    const anyOk = (results || []).some(x => x && x.r && x.r.ok);
    const open = OPEN_RX.test(qq) && !FOLLOW_RX.test(qq.trim()) && !asked && anyOk;
    const KI = kindInfo(qq, results, o.ctx, o.no), kind = KI.k;   // 이번 말·도구에 종류가 없으면 앞 사용자 말의 종류(10회차 qb05-4·qb17-3·qb16-2·qb01-5 — 이어 묻기 단추 없음)
    if (open && !CRIT_RX.test(t0)) { const sb = o.sortBasis || ((results || []).map(x => x && x.r && ((x.r.tbl && x.r.tbl.sort_basis) || (x.r.value && x.r.value.sort_basis))).filter(Boolean).pop() || '');
      if (sb) { const line = `이번에는 ${String(sb).replace(/\s*기준$/, '')} 기준으로 골랐어요. 다른 기준을 원하시면 아래 단추로 바꿔 볼 수 있어요.`; const P = t0.split(/\n\s*\n/); P.splice(Math.min(1, P.length), 0, line); t0 = P.join('\n\n'); added.push('기준'); } }
    if (!o.lean && open && kind && PURP[kind] && !(t0.match(PURP_RX) || []).length) { t0 = t0.replace(/\s+$/, '') + '\n\n목적별로 보면\n' + PURP[kind].map(x => '- ' + x + '.').join('\n'); added.push('목적별'); }
    let quick = Array.isArray(o.quick) && o.quick.length && KI.block !== 'neg' ? o.quick : null;   // 거절한 종류의 도구가 붙인 단추는 쓰지 않음
    if (!quick && !asked) { const k2 = kind || topicOf(qq) || (anyOk ? 'any' : ''); const P2 = PICK[k2] && open ? quickFor(k2, {}) : null; const N = NEXT_Q[k2] || NEXT_Q[topicOf(qq)] || null;
      quick = P2 && P2.length ? P2 : N ? N.map(([say, lab]) => ['~' + say, lab]) : null; if (quick) added.push('이어묻기'); }
    return { text: t0, quick, added };
  }
  const API = { supCheck, ppCheck, KKOMA, PICK, quickFor, priceBands, ORDER, TYPES, sysLines, classify, check, numCheck, PART, dqFix, kindOfCtx, kindSaid, activeKind, kindInfo, kindRole, unneg, rankDeep, firstSegs, PURP, NEXT_Q };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ASTYLE = API;
})(typeof window !== 'undefined' ? window : globalThis);
