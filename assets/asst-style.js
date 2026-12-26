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
      f: '대출 종류·가정(소득·집 수·지역) → 한도 결론 → 기준 표(LTV·DSR·규정 상한) → 경우별(소득·금리·기간) → 월 상환액 계산(도구 값) → 한계(은행 심사·금리 변동) → 이어 묻기' },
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

  /* 서버 지시문 줄(LLM_V2_STYLE) — 이 함수 결과가 tools/agent-backend.gs 에 그대로 들어감 */
  function sysLines() {
    const ord = ORDER.map((x, i) => `${'①②③④⑤⑥⑦⑧⑨'[i]} ${x[1]}(${x[2]})`).join(' ');
    return [
      `14. 답 구성(대표 12/26 21:21 "ChatGPT식 대화에 숫자만 집예보 데이터" — 모든 유형 공통 순서, 해당 없는 칸은 건너뛰고 빈 칸을 억지로 채우지 않음): ${ord}. 짧은 이어 묻기는 ①②⑧⑨만 짧게. 표·소제목은 마크다운.`,
      '14-1. 숫자·표기: 답의 모든 숫자는 이번 도구 결과·사용자 말에서만 가져온다. 없는 값은 "자료 없음"이라고 쓴다(지어내지 않음). 좋다·싸다·적합하다 같은 판단은 "참고 의견:"으로 쓰고 근거 숫자를 함께 쓴다. 기간은 실제 날짜(○○○○.○○.○○~○○○○.○○.○○ 계약)로 쓰고, 범위는 "○○구 전체 국토교통부 실거래 기준"처럼 시·군·구 전체 신고 거래를 본 것임을 해석 줄이나 표 아래에 밝힌다(공개 사이트 일부 사례를 고른 것이 아님). 지번은 도구가 가린 그대로.',
      '14-2. 기준이 애매할 때(순위·추천·"좋은 곳"): 기본 기준을 밝히고 바로 그 기준으로 답한 뒤, 끝에 "다른 기준(○○·○○·○○)으로도 볼 수 있어요"처럼 기준 2~4개를 제안한다. 되묻기만 하고 끝내지 않는다.',
      '14-3. 유형별 틀(공통 순서 안에서): ' + Object.keys(TYPES).map(k => `[${TYPES[k].t}] ${TYPES[k].f}`).join(' / ') + '.',
      `14-4. 꼬마빌딩(대표 12/26 22:31 — 지역마다 시세가 크게 달라 "작은 규모에 건물치고 크지 않은 금액"): nonres_rank(kind building, kkoma y)로 찾는다(기준 ${KKOMA.label}). 답 첫머리에 결과 kkoma 의 금액·규모 기준과 그렇게 정한 이유를 밝히고, ${KKOMA.ask}를 알려 주시면 다시 맞춰 드린다고 한 줄로 제안하되 되묻기만 하지 말고 기본값으로 바로 답한다. 사용자가 금액·면적을 말하면 그 값(price_min·price_max·gfa_max)이 우선이다. "투자가치·유망·추천" 순위는 거절하지 말고 metric value(투자 검토 후보 — 대지 3.3㎡당 낮은 순)로 답한다: "투자 검토 후보"라고 부르고 종합 점수·투자 추천 순위·미래가치라고 하지 않으며, "가격 높은 순" 결과를 투자가치 순위로 바꿔 부르지 않는다. 줄마다 결과의 현황·확인할 점을 장단점·리스크로 쓰고 판단은 "참고 의견:". 거래된 건물은 지금 매물이 아니라고 밝힌다. 목표 수익 계산은 "가격 × 목표 수익률 ÷ 12 가정 역산"이라고 밝힌다. 건물 정보(준공·연면적·용도지역·가까운 역)는 도구 결과에 있는 것만 쓰고 없으면 "자료 없음". 개발 계획은 future_plans 로 확인한다. 이어 묻기("1위와 2위 비교"·"30~50억만"·"다른 구도 같은 기준")는 같은 지역·기간·기준을 유지하고 새 조건만 바꾼다.`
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

  const API = { KKOMA, ORDER, TYPES, sysLines, classify, check, numCheck, PART };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ASTYLE = API;
})(typeof window !== 'undefined' ? window : globalThis);
