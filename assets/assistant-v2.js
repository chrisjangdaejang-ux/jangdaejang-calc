/* 내 비서 답변 파이프라인 v2 — 대표 12/24 08:49 "외부 AI보다 먼저 질문을 판단하고 답변에 개입하는 기존 규칙 구조를 완전히 제거해라"
   구조(한 경로):
     사람 말 → 외부 AI(llm-gateway chat, 서버 mode 'v2' 지시문 한 장) — 대화 전체를 보고 질문 이해·주제 전환·정정·부정·되묻기를 AI 가 판단
            → AI 가 집예보 도구(assistant-tools TOOLS 전부)를 직접 골라 부름 → 이 파일은 도구를 그대로 실행(낱말 규칙으로 인자를 고치거나 막지 않음)
              · 도구 계약(필수 입력): 결과를 크게 바꾸는 입력이 빠지면 계산하지 않고 { ok:false, why:'need', need:[…], why_text } — AI 가 보고 사용자에게 되물음
            → AI 본문 그대로 화면에(결론 상자·숫자 칸·강제 양식 없음). 후처리 4가지만: ① 숫자 출처 검사(llm-gateway numGuard — 어긋나면 AI 에 한 번 재작성 요청)
              ② 개인정보 가림(서버 aiMask + 화면 mask) ③ 경쟁 서비스 이름 빼기 ④ 집예보가 미래 가격을 예측한다는 문장 빼기
   쓰지 않는 것(v1 규칙 경로): preTools·groundArgs·cyFix·topicSwitch·needGate·calc 카드 고르기·parcel/switch/future/plan/hold/sanitize/fill 분기.
   AI 가 실패(장애·한도·시간 초과)하면 v1 으로 넘기지 않고 'AI 답을 만들지 못했어요' + [다시 시도] + 같은 자료 화면 바로가기(12/26 대표) — trace.v2fail 에 이유. v1 파일(assistant-hybrid.js)은 부르지 않음.
   켜기: 내 비서 화면(index.html)의 v2On() — 주소 ?v2=1 · 기기 jdj_v2=1 · 서버 설정 ASST_V2(기본 꺼짐, 대표 승인 뒤 켬). 시험: node tools/assistant-v2-test.js */
(function (root) {
  'use strict';
  /* 보유·거주 기간 읽기(HOLD_RS)는 도구 공용 assets/assistant-tools.js 로, 조각 입력 되묻기(FRAG — v1 규칙)는 assistant-hybrid.js 로 옮김(12/26 v2·v1 분리) */
  const TL_ = o => (o && o.TL) || root.JDJ_ATOOLS || (typeof require === 'function' ? require('./assistant-tools.js') : null);

  /* 도구 계약 — 결과를 크게 바꾸는 입력(AI 가 사용자 말에서 찾지 못해 비워 둔 것). 사용자가 '대충'을 원하면 AI 가 assume(가정 한 줄)을 넣어 부르므로 그때는 계산 */
  /* 개인 조건(그 사람만 아는 값) — 사용자 말에 그 항목이 나와야 도구 인자로 씀 */
  /* 본인 통장 문장(독립 검증 4차 판정 CEO-CEO#4: '배우자 통장은 없어요'를 본인 통장 없음(no_acc)으로 받아 7년 2개월이 0점 — 사람별로 나눔): 통장 말이 있고 배우자 말이 없는 문장만 */
  const SPOUSE_W = /(배우자|아내|남편|와이프|신랑|부인)/, ACC_W = /통장|청약\s*저축|청약\s*예금|주택\s*청약|가입/;
  const OWN_ACC = { test: x => ACC_W.test(x) && (!SPOUSE_W.test(x) || /본인|(^|[^가-힣])(제|내)\s*통장|나는|저는/.test(x)) };
  const PERSONAL = {
    chungyak: { nohome_years: /무주택|집\s*(이|은)?\s*없/, deps: /부양|가족|아내|남편|배우자|자녀|아이|애\s*(가|는|\d)|자식|부모|어머니|아버지|혼자|1인|미혼|싱글/, acc_years: OWN_ACC, acc_months: OWN_ACC, no_acc: OWN_ACC,
      spouse_acc_months: /(배우자|아내|남편|와이프)[^.?!\n]{0,12}통장|통장[^.?!\n]{0,12}(배우자|아내|남편|와이프)/, married: /결혼|혼인|미혼|싱글|신혼|기혼/, birth: /년생|생년|나이|\d\s*살|만\s*\d+\s*세/, homeown: /집|주택|무주택/ },
    loan_limit: { income: /연봉|소득|월급|버는|벌어|수입/, debt: /대출|빚|할부|마이너스/ },
    afford: { income: /연봉|소득|월급|버는|벌어|수입/, cash: /현금|모은|자금|예산|있어|가진/, debt_pay: /대출|빚|할부|상환/ }
  };
  /* 집 수(세금 결과를 수천만 원 바꾸는 개인 조건) — 사용자가 집 수를 말했을 때만 AI 값을 씀(7차 사전 J4#2·M3-10-apt#2: 말하지 않았는데 1주택·무주택으로 넣고 가정도 밝히지 않던 것).
     말하지 않았으면 빼고 → 취득세는 1·2·3주택 경우별 표(contract), 부대비용은 없음·1채·2채 이상 경우별 */
  const HOUSES_W = /(무주택|\d\s*주택|다주택|[한두세네]\s*채|\d\s*채|집\s*(이|은|은요|도)?\s*(없|있|하나|한\s*채|두\s*채|여러)|생애\s*(최초|첫)|첫\s*집|처음\s*(사는|집)|갈아타|일시적|주택\s*수)/;
  PERSONAL.acq_tax = { houses: HOUSES_W, first: HOUSES_W, temp: HOUSES_W };
  PERSONAL.closing_costs = { own: HOUSES_W };
  const EXACT = /(정확|정밀|제대로|자세히\s*계산|실제\s*값)/;
  const EXP_W = /(필요\s*경비|경비|수리비|수선비|중개\s*보수|복비|영수증|비용)/;
  /* 항목을 말한 문장에서 값 읽기: 숫자 → 그 값 · '없어요/0명' → 0 · 부정·불확정('따로 살아요' 등) → null(모름) · 숫자 없이 말만 → undefined(대조 안 함) */
  const KNUM = { '한': 1, '두': 2, '세': 3, '네': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10 };
  const numNear = (sn, re) => { const m = re.exec(sn); if (!m) return undefined; const v = m[1]; return /^\d+$/.test(v) ? +v : KNUM[v] != null ? KNUM[v] : undefined; };
  const NUMOF = {
    deps: sn => { if (/(따로\s*살|따로\s*사|같이\s*안\s*살|모르|글쎄|아마)/.test(sn)) return null; if (/(부양\s*가족|가족)[^.?!]{0,10}(없|0\s*명)/.test(sn) || /(한\s*명도|아무도)\s*없/.test(sn) || /혼자|1인\s*가구|싱글/.test(sn)) return 0;
      if (/아니라|아니고/.test(sn)) { const all = [...sn.matchAll(/(\d+|한|두|세|네|다섯)\s*명/g)]; if (all.length) { const v = all[all.length - 1][1]; return /^\d+$/.test(v) ? +v : KNUM[v]; } }
      return numNear(sn, /(?:부양\s*가족|가족|자녀|아이|애)[^\d.?!]{0,10}?(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?:명|분)/) ?? numNear(sn, /(\d+|한|두|세|네)\s*명[^.?!]{0,6}(?:부양|가족)/); },
    nohome_years: sn => { if (/(모르|글쎄|아마)/.test(sn)) return null; const i = sn.search(/무주택/); if (i < 0) return undefined; const cl = sn.slice(i).split(/(?:통장|청약\s*저축|청약\s*예금|부양|가족|가입|결혼|혼인|,)/)[0]; const all = [...cl.matchAll(/(\d+)\s*년/g)]; return all.length ? +all[all.length - 1][1] : undefined; },   // 무주택 말 뒤 다음 항목 전까지만(독립 검증 05:33: '무주택 3년이고 청약통장 7년'을 7로 읽던 것) · 'A가 아니라 B'는 마지막 값   // 'A가 아니라 B'는 마지막 값
    no_acc: sn => /(없|안\s*만들|해지|깼|해약)/.test(sn) && !/\d+\s*(년|개월)/.test(sn) ? undefined : null,   // 본인 통장 문장에 '없다'가 있을 때만 — 기간을 말했으면 없음이 아님
    acc_years: sn => numNear(sn, /(?:통장|청약\s*저축|가입)[^\d.?!]{0,8}(\d+)\s*년/),
    acc_months: sn => { const m = /(?:통장|청약\s*저축|가입)[^\d.?!]{0,8}(\d+)\s*년\s*(\d+)?\s*(?:개월)?/.exec(sn); if (!m) return undefined; return +m[1] * 12 + (m[2] ? +m[2] : 0); }
  };
  /* 바로 붙은 명시값(사용자 말 그대로 써도 되는 경우만 — 독립 검증 05:33: 느슨한 숫자 찾기로 AI 값을 덮어쓰면 '자녀 2명이지만 부양가족 1명'을 2로 바꿈).
     이 값이 있으면 그 값으로, 느슨한 값만 있고 AI 값과 다르면 빼고 도구가 물음(덮어쓰지 않음) */
  const STRONG = {
    deps: sn => { if (/(부양\s*가족)[^.?!\d]{0,4}(없|0\s*명)|부양\s*가족[^.?!\d]{0,4}(한\s*명도|아무도)\s*없/.test(sn)) return 0;
      const all = [...sn.matchAll(/부양\s*가족(?:은|는|이|가)?\s*(?:[가-힣]{1,4}\s*)?(\d+|한|두|세|네|다섯)\s*명(?:이\s*아니라\s*(\d+|한|두|세|네|다섯)\s*명)?/g)];
      if (all.length !== 1) return undefined; const v = all[0][2] || all[0][1]; return /^\d+$/.test(v) ? +v : KNUM[v]; },
    nohome_years: sn => { const c = /무주택\s*(?:기간)?(?:은|는|이|가)?\s*(\d+)\s*년이?\s*아니라\s*(\d+)\s*년/.exec(sn); if (c) return +c[2];
      const all = [...sn.matchAll(/무주택\s*(?:기간)?(?:은|는|이|가)?\s*(\d+)\s*년(?!\s*이?\s*아니)/g)]; return all.length === 1 ? +all[0][1] : undefined; },
    acc_months: sn => { const all = [...sn.matchAll(/(?:청약\s*)?(?:통장|저축|예금)(?:은|는|이|가)?\s*(?:본인\s*)?(?:가입\s*)?(\d+)\s*년\s*(?:(\d+)\s*개월)?/g)]; return all.length === 1 ? +all[0][1] * 12 + (all[0][2] ? +all[0][2] : 0) : undefined; }
  };
  const EXPU = /(모르|몰라|모름|기억\s*(안|이\s*안)|없어요|없어|없음|안\s*남|영수증\s*없|추정|대충|대략)/;
  const ROUGH = /(대충|대략|어림|대강|가정해|가정하고|예시로|아무\s*가정|모르겠는데\s*그냥|러프)/;
  const KINDS_NONHOUSE = /^(offi|comm|building|land|farmland)$/;
  const NEED = {
    acq_tax: a => KINDS_NONHOUSE.test(String(a.kind || '')) ? [] : [].concat(a.houses == null && a.first !== 'y' ? [['houses', '산 뒤 우리 세대 집 수', '1주택 1~3%, 조정대상지역 2주택 8%·3주택 12%라 수천만 원 달라져요']] : [],
      (+a.houses >= 2 && !a.code && !a.gu) ? [['region', '집이 있는 지역(시·군·구)', '조정대상지역이면 2주택 이상 중과(8%·12%), 아니면 1~3%예요']] : []),
    transfer_tax: a => [].concat(a.acq == null && !(a.hold_months > 0) ? [['acq', '산 날(연·월)', '보유 기간에 따라 세율·장기보유특별공제가 달라져요']] : [], a.acqp == null ? [['acqp', '산 값', '차익을 계산하는 기준이에요']] : [],
      a.salep == null ? [['salep', '팔 값', '차익을 계산하는 기준이에요']] : [], (!KINDS_NONHOUSE.test(String(a.kind || '')) && a.hh == null) ? [['hh', '우리 세대 집 수', '1세대 1주택이면 비과세(12억 원까지)라 세금이 0원일 수 있어요']] : []),
    loan_limit: a => [].concat(a.income == null ? [['income', '연소득(세전)', '1년에 갚는 원리금이 소득의 40%를 넘을 수 없어(DSR) 소득에 따라 한도가 크게 달라져요']] : [], a.own == null ? [['own', '지금 가진 집(무주택·1주택·2주택 이상)', '무주택이면 담보 비율이 높고, 집이 있으면 한도가 크게 줄거나 막혀요']] : [],
      (!a.code && !a.group && !a.region) ? [['region', '살 집의 지역', '서울·경기 규제지역이면 담보 비율이 낮아 한도가 수천만~억 원 달라져요']] : []),
    afford: a => a.pay != null && a.income == null ? [] /* 한 달에 감당할 돈으로 빌릴 원금을 셈하는 데는 집 수·지역이 필요 없음 */ : [].concat(a.income == null && a.pay == null ? [['income', '연소득(세전)', '소득에 따라 대출 한도와 살 수 있는 집값이 크게 달라져요']] : [], a.own == null ? [['own', '지금 가진 집(무주택·1주택·2주택 이상)', '집이 있으면 대출 한도가 크게 줄어요']] : [],
      (!a.code && !a.group && !a.region) ? [['region', '살 집의 지역', '규제지역이면 담보 비율이 낮아 살 수 있는 집값이 달라져요']] : [])
  };
  function contract(name, args) {
    const a = args || {}, f = NEED[name];
    if (!f || (typeof a.assume === 'string' && a.assume.trim())) return null;
    const miss = f(a); if (!miss.length) return null;
    return { ok: false, why: 'need', need: miss.map(x => x[0]),
      ask: { t: `정확히 계산하려면 ${miss.map(x => x[1]).join(', ')}이(가) 필요해요`, why: '이걸 여쭤보는 이유: ' + miss.map(x => x[2]).join(' · ') },
      msg: '이 항목을 지어 넣지 말고 사용자에게 한 번에 쉽게 물어보세요(왜 묻는지 한 줄). 사용자가 이미 말했으면 그 값을 넣어 다시 부르세요. 사용자가 대충을 원하면 가정을 assume 에 적어 다시 부르세요.' };
  }

  /* 후처리 ③④ — 문장 단위로 빼고 바꾸지 않음(숫자를 규칙으로 고치지 않음) */
  const RIVAL = /(호갱노노|직방|다방|아실|리치고|부동산\s*R114|부동산114|KB\s*부동산|네이버\s*부동산|피터팬|밸류맵|디스코|부동산플래닛|아파트너|호갱|땅야|부동부동)/;
  const PREDICT = /집예보[^.\n]{0,40}(예측|전망|예상)[^.\n]{0,30}(오를|오른다|상승|떨어|하락|억\s*원|만\s*원)|집예보[^.\n]{0,60}(오를|올라|상승|떨어|하락)[^.\n]{0,20}(예측|전망|예상)|집예보[^.\n]{0,20}(미래\s*가격|향후\s*가격)/;
  /* 내부 처리 사정이 답에 새어 나온 문장(전국 대화 시험 AC-2: '도구가 반환한 목록에서는 15곳의 세부 정보를 확인할 수 있어') — 문장째 뺌(숫자는 바꾸지 않음) */
  const INTERNAL = /(도구(가|에서)?\s*(반환|돌려준|목록)|전달된\s*결과|결과에\s*\d+\s*곳(만|중)|세부\s*정보를\s*확인할\s*수\s*있|길이\s*때문에|AI\s*에게만|trimmed|JSON|함수)/;
  /* 단가 표기는 '3.3㎡당'(대표 12/26 · 5회차 비교 세트 '평당' 재발 방지 — 출력 단계에서): 'N평당'·'평당 가격' → '3.3㎡당' (사용자 말 인용·면적 '84㎡ 당첨'은 그대로) */
  const PYUNG = t => String(t).replace(/(^|[^\d.가-힣])평당(?=\s|[0-9가-힣(]|$)/g, '$13.3㎡당').replace(/(^|[^\d.])1\s*평당/g, '$13.3㎡당');
  /* ㎡당 금액도 3.3㎡당을 먼저(대표 규칙 — 모든 자료 3.3㎡당 · 5회차 c2-4 '기본형건축비 ㎡당 232만 8천 원'): '㎡당 N원' → '3.3㎡당 X(㎡당 N원)'. 이미 3.3㎡당 값 옆 괄호 안이면 그대로 */
  const wonOf = s0 => { let r = 0, m; const x = String(s0).replace(/,/g, ''); if ((m = /(\d+(?:\.\d+)?)\s*억/.exec(x))) r += +m[1] * 1e8; if ((m = /(\d+(?:\.\d+)?)\s*만/.exec(x))) r += +m[1] * 1e4; if ((m = /(?:만\s*)?(\d+)\s*천/.exec(x))) r += +m[1] * 1e3;
    if (!/[억만천]/.test(x) && (m = /(\d+(?:\.\d+)?)/.exec(x))) r = +m[1]; return r; };
  const wonKo = w => { w = Math.round(w); if (w >= 1e8 - 5e3) { const tm = Math.round(w / 1e4), e = Math.floor(tm / 1e4), mn = tm % 1e4; return `${e}억${mn ? ' ' + mn.toLocaleString('ko-KR') + '만' : ''} 원`; } if (w >= 1e6) return `${Math.round(w / 1e4).toLocaleString('ko-KR')}만 원`; if (w >= 1e4) { const th = Math.round(w / 100), mm = Math.floor(th / 100), rr = (th % 100) * 100; return `${mm}만${rr ? ' ' + rr.toLocaleString('ko-KR') + '원' : ' 원'}`; } return `${w.toLocaleString('ko-KR')}원`; };
  const M2 = t => String(t).replace(/(^|[^\d.])((?:㎡|m²|제곱미터)\s*당\s*(?:약\s*)?((?:\d[\d,]*(?:\.\d+)?\s*(?:억|만|천)?\s*)+원))/g, (m, pre, all, amt, off, str) => {
    const before = str.slice(Math.max(0, off - 40), off); if (/3\.3\s*$/.test(before + pre) || /3\.3\s*㎡\s*당[^()]*\([^)]*$/.test(before + pre)) return m;
    const w = wonOf(amt); if (!(w > 0)) return m; return `${pre}3.3㎡당 ${wonKo(w * 400 / 121)}(${/공시\s*지가[^.]{0,12}$/.test(before + pre) && !/공시/.test(all) ? '공시지가 ' : ''}${all.trim()})`; });
  function tidy(text) {
    const lines = String(text || '').split('\n').map(PYUNG).map(M2).map(l => {
      if (/^\s*\|/.test(l)) return RIVAL.test(l) ? '' : l;   // 표 줄은 통째로
      return l.split(/(?<=[.!?。])\s+/).filter(sn => !RIVAL.test(sn) && !PREDICT.test(sn) && !INTERNAL.test(sn)).join(' ');
    });
    /* 받침 있는 단위 뒤 '예요·였'(6회차 LOCAL qb10-4 '460만 원예요') → '이에요·이었' */
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/(\d\s?(?:만|억)?\s?[원건])(\([^()\n]*\))?(\*\*)?(예요|였|로(?=\s))/g, (m, w, p, b, e) => `${w}${p || ''}${b || ''}${e === '예요' ? '이에요' : e === '였' ? '이었' : '으로'}`).trim();
  }
  const DENY = /(자료를?\s*(지금\s*)?(확인|조회)할\s*수\s*없|자료(에서|가)?\s*(확인되지|확인하지\s*못|찾지\s*못|없어\s*(특정|추천))|실거래\s*자료를\s*확인할\s*수\s*없|사실처럼\s*추천하(진|지)\s*않|추천하지\s*않(을게|겠)|특정할\s*수\s*없어|도구\s*결과가\s*없)/;
  /** 도구 자료가 있는데 '확인할 수 없어요·추천하지 않을게요' 문장(자기모순) 빼기 — 표 줄은 그대로 */
  function denyStrip(text, hasData) {
    if (!hasData) return text;
    return String(text || '').split('\n').map(l => /^\s*\|/.test(l) ? l : l.split(/(?<=[.!?。])\s+/).filter(sn => !DENY.test(sn)).join(' ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  /* 화면 쪽 개인정보 가림(서버도 가림) — 전화·주민번호·이메일 */
  const mask = s => String(s || '').replace(/\b01[016789][-\s]?\d{3,4}[-\s]?\d{4}\b/g, '010-****-****').replace(/\b\d{6}[-\s]?[1-4]\d{6}\b/g, '******-*******').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '(이메일)');
  const keyOf = s => mask(s).replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();   // 직전 답 대조용(꾸밈·줄바꿈 없이)

  function create(o) {
    o = o || {};
    const gw = o.gw, E = o.E || {}, T = TL_(o);   // o.legacy(v1)는 받아도 쓰지 않음(12/26)
    /* v2 도구 환경: 화면 환경(E)을 그대로 읽되 v2 전용 표시만 덧붙임(v1 과 같은 E 를 바꾸지 않게 — 프로토타입 연결)
       expAskFirst: 대표 12/24 10:50 양도세·매도 정산 필요경비는 먼저 묻고(need), 모르면 추정값으로 계산하되 추정이라 밝힘(#589 transfer_tax·sell_settle exp/exp_unknown) */
    const EV = Object.create(E); EV.expAskFirst = 1;
    const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i);
    /** '송도동'·'연수구 송도동'·'인천 송도동' → { region: '인천광역시 연수구', dong: '송도동' } — 동이 한 시·군·구에만 있을 때만(여럿이면 그대로 — 도구가 되물음) */
    const leanOn = () => o.lean === true || (() => { try { return root.localStorage && root.localStorage.getItem('jdj_v2lean') === '1' || root.JDJ_LEAN === 1; } catch (e) { return false; } })();   // 새 구조 켬(기본 꺼짐)
    const loanBad = (x, rs, said) => { const XC = root.JDJ_XCOST || (typeof require === 'function' ? (() => { try { return require('./asst-tool-costs.js'); } catch (e) { return null; } })() : null); return XC && XC.loanWrong ? XC.loanWrong(x, rs, said) : []; };
    function regionFix(text) {
      const t = String(text || '').trim(); if (!/[가-힣0-9](동|\d가|읍|면)(?=$|\s)/.test(t)) return null;
      const B = root.JDJ_BJD || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null);
      const MK = root.JDJ_AMKT || (typeof require === 'function' ? (() => { try { return require('./asst-market.js'); } catch (e) { return null; } })() : null);
      const R = B && MK && MK.regionFind ? MK.regionFind(t, B) : null;
      if (!R || !R.dong || !R.codes || R.codes.length !== 1) return null;
      const g = (B.g || {})[R.codes[0]] || '', sdN = ((B.sd || {})[String(R.codes[0]).slice(0, 2)] || [])[0] || '';
      if (!g) return null;
      return { region: (sdN ? sdN + ' ' : '') + g, dong: R.dong };
    }
    /** '노원구'·'분당구'·'성남시 분당구' → 시·군·구 코드(하나일 때만). hint 에 시·도·시 이름이 있으면 그것으로 가림 */
    function guCode(gu, hint) {
      const B = root.JDJ_BJD || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null); if (!B || !B.g) return '';
      const n = String(gu).replace(/\s+/g, ''), H = String(hint || '');
      let cs = Object.keys(B.g).filter(k => { const v = String(B.g[k]).replace(/\s+/g, ''); return v === n || v.endsWith(n) && n.length >= 2 && /(구|군|시)$/.test(n); });
      if (cs.length > 1) { const f = cs.filter(k => ((B.sd || {})[k.slice(0, 2)] || []).some(a => a && H.indexOf(a) >= 0) || String(B.g[k]).split(/\s+/).some(w => w.length >= 2 && w !== gu && H.indexOf(w) >= 0)); if (f.length) cs = f; }
      return cs.length === 1 ? cs[0] : '';
    }
    /* 도구가 돌려준 화면 재료(표 tbl·tbl2·접기 fold·후속 단추 quick·최근 거래 표 tradeTables·그래프 charts·계산표 calcViews)를 v1 과 같은 칸으로 — AI 글 아래에 같은 렌더러가 그림.
       숫자는 도구 결과 그대로라 AI 글(숫자 검사 통과)과 같은 출처. 계산표는 사용자가 계산을 물었을 때만(대표 12/23 22:46) */
    const ATB = () => root.JDJ_ATABLES || (typeof require === 'function' ? (() => { try { return require('./asst-tables.js'); } catch (e) { return null; } })() : null);
    const TB_TOOLS = { closing_costs: 1, budget_search: 1, cy_rules: 1, cy_scores: 1, redev_pick: 1, cy_notices: 1, cy_nearby: 1, switch_recommend: 1, region_rank: 1, nonres_rank: 1, region_lease: 1, area_trades: 1, market_lookup: 1, cy_special: 1 };
    /* 같은 계산 카드가 3장 이상(후보마다 취득세 등 — 5차 뒤 운영 J1·J4 '취득세까지 포함하면?'에 카드 5~6장이 이어져 4,000자)이면 첫 장(계산 과정)만 카드로 두고
       전부를 한 표로(입력 중 서로 다른 칸 + 결과 — 숫자는 카드 값 그대로, 계산 새로 하지 않음). 표 칸이 이미 차 있으면 그대로 둠 */
    /* 계산 카드 관련성(6차 J4#2 '전세 끼고 사면 얼마?'에 AI 가 부른 '조건에 맞는 단지 183곳' 카드가 붙던 것 — AI 가 고른 도구라도 답과 질문에 쓰이지 않은 카드는 붙이지 않음).
       붙이는 기준(둘 중 하나): ① 질문이 그 카드의 주제(취득세·중개보수·대출·양도세·보유세·가점·수익률·전세가율·부대비용·월세 등)를 말함 ② AI 답 본문이 카드의 결과·과정 숫자를 씀.
       카드 숫자는 그대로 — 고르기만 함 */
    const CARD_TOPIC = [/취득세/, /중개\s*보수|복비/, /대출|한도|LTV|DSR/i, /양도/, /보유세|재산세|종부세|종합부동산세/, /가점|청약/, /수익률|월세/, /전세가율/, /부대\s*비용|집값\s*말고|드는\s*돈|비용/, /증여|상속/, /분담금|재건축|재개발/, /이사|전환/];
    const numsIn = s => (String(s || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []).filter(x => x.length >= 2 || /\./.test(x));
    const topicOf = v => { const title = String(v && v.title || '') + ' ' + String(v && v.result && v.result.label || ''); return CARD_TOPIC.findIndex(re => re.test(title)); };
    const usedIn = (v, body) => { const B = ' ' + String(body || '').replace(/,/g, '') + ' ';
      const ns = [].concat(numsIn(v.result && v.result.value), ...(v.rows || []).map(r => numsIn(r && r.value)));
      return ns.some(x => new RegExp('(^|[^\\d.])' + x.replace('.', '\\.') + '(?![\\d])').test(B)); };
    /* 같은 주제 카드가 여럿이면 답이 숫자를 쓴 카드만(6차 재확인 J5#3: 실제 매매가 3억 7,400만 원 2주택 카드와 함께 AI 가 부른 '5억 기준' 카드가 붙어 숫자가 어긋나던 것) */
    /* 질문 의도와 맞아야만 붙는 카드(engine #333 N-2#2: '1억 5천짜리 사면 월세 얼마 받아야 5% 나와?'에 AI 가 부른 임대료 증액 카드(1억 5,000만 × 5% = 750만)가
       답의 '연 임대료 750만 원'과 숫자가 같아 붙던 것 — 수익률 질문 ≠ 증액 상한). 제목이 앞 규칙이면 질문이 뒤 규칙을 말할 때만, 숫자가 같아도 붙이지 않음 */
    const CARD_NEED = [[/올려\s*달|증액|인상|올릴\s*수/, /올려|올리|올린|증액|인상|갱신|재계약/]];
    const intentOk = (v, q) => { const title = String(v && v.title || '') + ' ' + String(v && v.result && v.result.label || ''); return CARD_NEED.every(([tr, qr]) => !tr.test(title) || qr.test(String(q || ''))); };
    function cardsRel(cvs, q, body) {
      cvs = cvs.filter(v => intentOk(v, q));
      const used = cvs.map(v => usedIn(v, body)), tp = cvs.map(topicOf);
      return cvs.filter((v, i) => used[i] || (tp[i] >= 0 && CARD_TOPIC[tp[i]].test(String(q || '')) && !cvs.some((w, j) => j !== i && used[j] && tp[j] === tp[i])));
    }
    function calcMany(msg) {
      const cv = msg.hy.calcViews || [], title = cv[0] && cv[0].title;
      if (cv.length < 3 || !cv.every(v => v.title === title && v.result) || (msg.hy.tbl && msg.hy.tbl2)) return;
      const labs = []; cv.forEach(v => (v.inputs || []).forEach(x => { if (labs.indexOf(x.label) < 0) labs.push(x.label); }));
      const val = (v, l) => { const x = (v.inputs || []).find(y => y.label === l); return x ? String(x.value) : ''; };
      const vary = labs.filter((l, i) => i === 0 || cv.some(v => val(v, l) !== val(cv[0], l)));
      const nt = cv.some(v => (v.result.note || '') !== (cv[0].result.note || ''));   // 결과 설명(세율 근거 등)이 서로 다르면 칸으로(1주택·2주택 중과가 같은 표에서 구분되게)
      const T = { cap: `${title} — ${cv.length}건 한눈에(계산 과정은 위 첫 계산)`, head: vary.concat([cv[0].result.label]).concat(nt ? ['기준'] : []), rows: cv.map(v => vary.map(l => val(v, l) || '-').concat([String(v.result.value)]).concat(nt ? [v.result.note || '-'] : [])) };
      if (!msg.hy.tbl) msg.hy.tbl = T; else msg.hy.tbl2 = T;
      msg.hy.calcViews = cv.slice(0, 1);
    }
    async function views(msg, results, t, E2) {
      /* 답 화면 다듬기 공용 함수(assets/asst-view.js) — v1 규칙 파일(assistant-hybrid.js)은 부르지 않음(12/26 대표 '질문 가로채기 완전 제거' · 시험 tools/v2-no-v1-test.js) */
      const HB = root.JDJ_AVIEW || (typeof require === 'function' ? (() => { try { return require('./asst-view.js'); } catch (e) { return null; } })() : null);
      const AS = root.JDJ_ANSWER || (typeof require === 'function' ? (() => { try { return require('./answer-schema.js'); } catch (e) { return null; } })() : null);
      const okR = (results || []).filter(x => x && x.r && x.r.ok);
      const tbls = okR.filter(x => TB_TOOLS[x.tool] && x.r.tbl && Array.isArray(x.r.tbl.rows) && x.r.tbl.rows.length);
      const dedupe = tb => { if (HB && HB.dupTbl && HB.stripDupMd && HB.dupTbl(tb, msg.hy.t)) msg.hy.t = HB.stripDupMd(msg.hy.t, tb); };
      /* 순위·목록 표(nonres_rank·region_rank)는 답 글이 그 표의 항목을 하나라도 말할 때만(전국 대화 시험 N-13#2: 강릉 오피스텔 전세 질문에 상가 임대수익률 순위표가 붙던 것) */
      const rowName = r0 => String((Array.isArray(r0) ? r0[0] : r0) || '').replace(/^\s*\d+\.\s*/, '').replace(/\s*\(.*$/, '').trim();
      const usedTbl = x => !/^(nonres_rank|region_rank)$/.test(x.tool) || x.r.tbl.rows.some(r0 => { const nm = rowName(r0); return nm.length >= 2 && String(msg.hy.t || '').indexOf(nm.split(/\s+/).pop()) >= 0; });
      const dropT = msg.hy._dropT = [];   // 화면에서 뺀 표의 도구 — 그 도구의 기준 줄(asOf)도 빼서 한 답의 기간이 하나로(handle 에서 정리)
      for (let i = tbls.length - 1; i >= 0; i--) if (!usedTbl(tbls[i])) dropT.push(tbls.splice(i, 1)[0].tool);
      /* AI 가 답 끝 줄에 붙일 표를 적었고 그 가운데 목록 표가 있으면 그것만 · 사용자가 뺀 종류의 목록 표는 붙이지 않음(asst-meta) */
      { const sh = (E2 && E2.metaShown) || [], no = (E2 && E2.metaNo) || [], g = k => (k === 'building' ? 'shop' : k), pickd = tbls.some(x => sh.indexOf(x) >= 0);
        for (let i = tbls.length - 1; i >= 0; i--) if ((pickd && sh.indexOf(tbls[i]) < 0) || no.some(k => g(k) === g(String((tbls[i].args || {}).kind || '')))) dropT.push(tbls.splice(i, 1)[0].tool); }
      /* 시세를 물었는데 순위표(3회차 s041 '광주 서구 빌라 시세 어때?' — 기간별 거래 표 위에 '거래가 높은 거래 5건' 순위표가 붙어 대표값처럼 읽힘): 순위·높은·싼 낱말이 없고 기간별 거래 표가 있으면 순위표는 붙이지 않음 */
      { const q0 = String(t || ''); if (/(시세|얼마|가격|어때|요즘)/.test(q0) && !/(순위|높은|비싼|싼|낮은|저렴|추천|TOP|베스트|제일|가장|어디|골라)/i.test(q0) && okR.some(x => x.tool === 'area_trades' && Array.isArray(x.r.tradeTables) && x.r.tradeTables.length))
        for (let i = tbls.length - 1; i >= 0; i--) if (/^(nonres_rank|region_rank)$/.test(tbls[i].tool)) dropT.push(tbls.splice(i, 1)[0].tool); }
      const bsr = tbls.filter(x => x.tool === 'cy_notices').pop() || tbls.pop();
      /* 표 범위 ≠ 질문 범위(대표 12/26 16:56 '시립대 근처' 질문에 '서울 전체' 순위 표): 근처·주변·역세권을 물었는데 도구가 근처(dongs·near·dong)로 좁히지 않은 지역 전체 표면 '참고: ○○ 전체'로 이름을 붙임 */
      const NEAR_Q = /(근처|주변|인근|부근|가까운|역세권|반경|도보|걸어서)/.test(String(t || ''));
      const wideOf = x => x && /^(region_rank|nonres_rank|budget_search|area_trades|comm_price)$/.test(x.tool) && !narrowed(x.args);   // 빈 배열·빈 글자는 좁힌 것 아님(ChatGPT 08:35Z)
      if (bsr) { const v = bsr.r; if (Array.isArray(v.tradeTables)) msg.hy.tradeTables = v.tradeTables; dedupe(v.tbl); msg.hy.tbl = Object.assign({}, v.tbl); if (NEAR_Q && wideOf(bsr)) { msg.hy.tbl = null; msg.hy.tradeTables = null; msg.hy.noAutoTrades = 1; msg.hy.scope_hidden = String(bsr.args.region || '지역'); }   /* 근처를 물었는데 지역 전체 표 — 사용자 동의 없이 범위를 넓힌 표는 숨김(ChatGPT 08:35Z) */
        else if (NEAR_Q && bsr.args && filled(bsr.args.dongs) && !filled(bsr.args.near) && msg.hy.tbl) { const ds = [].concat(Array.isArray(bsr.args.dongs) ? bsr.args.dongs : String(bsr.args.dongs).split(/[,·\s]+/)).filter(Boolean).slice(0, 8); msg.hy.tbl.cap = `근처 동(${ds.join('·')})으로 찾은 표 — 실제 거리는 재지 않았어요 · ${msg.hy.tbl.cap || ''}`; msg.hy.tbl.scope_dongs = ds; } if (Array.isArray(v.quick) && v.quick.length) msg.hy.quick = v.quick.slice(0, 7); }
      if (bsr && bsr.tool === 'cy_notices') { const nb = tbls.filter(x => x.tool === 'cy_nearby').pop(); if (nb) { dedupe(nb.r.tbl); msg.hy.tbl2 = Object.assign({}, nb.r.tbl); } }
      if (!bsr) { const qx = (results || []).filter(x => x && (x.tool === 'budget_search' || x.tool === 'nonres_rank') && x.r && Array.isArray(x.r.quick) && x.r.quick.length).pop(); if (qx) msg.hy.quick = qx.r.quick.slice(0, 5); }
      /* 좁히기 단추(대표 12/26 22:54 — 기본 기준으로 먼저 답하고 대화로 범위를 좁힘): 찾기·순위 도구를 썼는데 도구 단추가 없으면 유형별 단추(asst-style PICK 한 곳) */
      if (!msg.hy.quick || !msg.hy.quick.length) { const AS = root.JDJ_ASTYLE || (typeof require === 'function' ? (() => { try { return require('./asst-style.js'); } catch (e) { return null; } })() : null);
        const sx = (results || []).filter(x => x && x.r && x.r.ok && /^(budget_search|region_rank|nonres_rank)$/.test(x.tool)).pop();
        const pk = sx ? (sx.tool === 'region_rank' ? 'apt' : sx.tool === 'budget_search' ? ({ apt: 'apt', offi: 'offi' })[String((sx.args || {}).kind || 'apt')] : ({ building: 'building', shop: 'shop', land: 'land', offi: 'offi' })[String((sx.args || {}).kind || '')]) : '';
        if (AS && AS.quickFor && pk) { const q = AS.quickFor(pk, {}); if (q.length) msg.hy.quick = q; } }
      /* 대화 품질 보강(3회차 대화 품질 28% — 기준 밝힘·목적별 정리·이어 묻기, 모든 유형 공통 · asst-style dqFix 한 곳): 빠진 칸만 숫자 없이 */
      { const AS = root.JDJ_ASTYLE || (typeof require === 'function' ? (() => { try { return require('./asst-style.js'); } catch (e) { return null; } })() : null);
        if (AS && AS.dqFix && msg.hy && typeof msg.hy.t === 'string' && msg.hy.t.trim()) { const D = AS.dqFix(msg.hy.t, t, results, { quick: msg.hy.quick, sortBasis: msg.hy.tbl && msg.hy.tbl.sort_basis, ctx: E2 && E2.ctxAll, no: E2 && E2.metaNo, lean: leanOn() });
          msg.hy.t = D.text; if (D.quick && D.quick.length && !(msg.hy.quick && msg.hy.quick.length)) msg.hy.quick = D.quick; if (D.added.length) msg.hy.dq = D.added; } }
      const rvr = okR.filter(x => x.tool === 'redev_value' && x.r.value && Array.isArray(x.r.value.rows) && x.r.value.rows.length).pop();
      if (rvr) { const v = rvr.r.value, T2 = { cap: v.cap || '재건축·재개발 투자 어림 — 추정, 가정은 아래', head: ['항목'].concat(v.cols || []), rows: v.rows, note: v.tnote || '' };
        /* 구역 순위표(redev_pick)가 이미 있으면 그 표를 그대로 두고 어림 표는 둘째 칸(대표 12/28 16:36 — 결론은 1순위 단지인데 표는 다른 단지 어림이라 어긋나던 것) */
        if (msg.hy.tbl && bsr && bsr.tool === 'redev_pick') { const vd = bsr.r.value && bsr.r.value.verdict, base = z => String(z || '').replace(/아파트$/, ''); if (!vd || !vd.top || !(v.items || []).some(it => it && base(it.name) === base(vd.top))) T2.cap = `참고 — 위 순위와 별개로 계산한 ${(v.cols || []).join('·')} · ${T2.cap}`; msg.hy.tbl2 = T2; } else msg.hy.tbl = T2; }
      if (!msg.hy.scope_hidden && HB && HB.rangeTablesOf) { const rt = HB.rangeTablesOf(okR); if (rt) msg.hy.tradeTables = rt; }   // 고객이 말한 달력 기간 표가 먼저
      if (!msg.hy.tradeTables && !msg.hy.scope_hidden) { const own = okR.filter(x => Array.isArray(x.r.tradeTables) && x.r.tradeTables.length), TB = ATB(), P = TB ? TB.pick(results, (E2 && E2.body0) || msg.hy.t, E2 && E2.metaShown, E2 && E2.metaNo) : null;
        /* 실거래 표는 AI 가 부른 종류별로 나란히 · 못 받은 종류를 다른 종류 표로 대신하지 않음(asst-tables — 질문 낱말로 고르지 않음, 12/28 #919). 종류가 하나뿐이면 예전처럼 마지막 표 */
        const rest = P ? own.filter(x => P.hide.indexOf(x) < 0) : own, o1 = rest[rest.length - 1];
        if (P && P.multi) msg.hy.tradeTables = [].concat(...P.show.map(x => x.r.tradeTables)); else if (o1) msg.hy.tradeTables = o1.r.tradeTables; else if (own.length) msg.hy.noAutoTrades = 1; }
      /* 물은 거래 종류 지키기(대표 12/26 공통 규칙 · 은마 P0): 전세·월세를 물었는데 도구가 준 표가 매매 거래 표뿐이면 붙이지 않음 */
      { const q = String(t || ''), rq = /(전세|월세|전월세|보증금|임대료)/.test(q), sq = /(매매|매수|매도|집값|실거래가|사려|살\s*때)/.test(q);
        if (rq && !sq && Array.isArray(msg.hy.tradeTables)) { const kept = msg.hy.tradeTables.filter(g => g && /(전세|월세|전월세|보증금)/.test(String(g.cap || '') + ' ' + (g.head || []).join(' '))); msg.hy.tradeTables = kept.length ? kept : null; msg.hy.noAutoTrades = !kept.length; } }
      /* 글과 표는 같은 도구 결과에서(SSOT — 평가 1회차 12/26 '울산 남구 빌라 거래량' 글 33건(trade_volume 달 단위) · 표 22건(거래 목록 날짜 기준)):
         도구가 직접 준 표만 붙이고, 자동 거래 표는 같은 기간 규칙으로 계산하는 시세 도구(market_lookup — 거래 목록과 같은 끝 날·같은 3개월)일 때만 */
      if (!msg.hy.tradeTables && !msg.hy.noAutoTrades && HB && HB.autoTrades && (results || []).some(x => x && x.tool === 'market_lookup' && x.r && x.r.ok)) { const tt = await HB.autoTrades((results || []).filter(x => x && x.tool === 'market_lookup'), E2, 0, t).catch(() => null); if (tt && tt.length) msg.hy.tradeTables = tt; }
      /* 계산 카드를 붙이는 때(v1 과 같게 — 12/26 v1·v2 기능 대조): 계산 낱말 · 숫자를 말한 계산 도구(가점·세금·대출) · 비서가 물은 값을 답한 말 · '말고·는?' 짧은 이어 묻기(앞 말이 계산) */
      const lastU = String((E2 && E2.lastU) || ''), lastB = String((E2 && E2.lastB) || '');
      const numCalc = /\d/.test(String(t || '')) && (results || []).some(x => x && /^(chungyak|acq_tax|transfer_tax|loan_limit|afford|switch_funds)$/.test(x.tool) && x.r && x.r.ok && (x.r.calcView || (x.r.value && x.r.value.calcView)));
      const supply = /\d/.test(String(t || '')) && /(알려\s*주|알려주|어떻게\s*되|인가요\s*\?|있으신가요|몇\s*(년|명|개월)|아니라|아니고)/.test(lastB + ' ' + String(t || ''));
      const calcQ = HB && HB.CALC_Q && (HB.CALC_Q.test(String(t || '')) || numCalc || supply || (String(t || '').length <= 30 && /(말고|는\s*[?？]?$|은\s*[?？]?$|도\s*[?？]?$|어때|바꾸|바꿔)/.test(String(t || '')) && HB.CALC_Q.test(lastU)));
      if (HB && HB.calcViewsOf && calcQ) { const LOAN_Q = /(대출|한도|LTV|DSR|빌리|빌릴|담보|융자)/i.test(String(t || '')), cv = HB.calcViewsOf((results || []).filter(x => !(x && x.tool === 'region_lease' && !/(수익|월세|임대\s*수입)/.test(String(t || ''))) && !(x && /^(comm_loan|loan_limit)$/.test(x.tool) && !LOAN_Q)));   /* 대출을 묻지 않았으면 대출 카드 안 붙임(운영 v2 12/26 '오피스텔 5% 수익 월세'에 오피스텔 담보대출 카드) */ /* 수익률 예시 카드는 수익률·월세를 물었을 때만(6차 V-R1 '송파구 전세가율'에 수익률 0.8% 카드가 붙던 것) */ const cvR = cardsRel(cv || [], t, msg.hy.t); if (cvR.length) { msg.hy.calcViews = cvR; if (HB.stripCalcDupMd) msg.hy.t = HB.stripCalcDupMd(msg.hy.t, cvR); calcMany(msg); } }
      if (AS && AS.chartsOf) { const ch = AS.chartsOf(results); if (ch && ch.length) msg.hy.charts = ch; }
    }
    let last = null, talkRegion = '', PREV = [], HIST = [], LASTK = [], HPT = [], HRES = [], LASTP = null, REFS = [];   // PREV: 가장 최근에 성공한 자료 조회(도구·정규화된 전체 조건 — 화면 안에서만). 그 뒤 자료 조회가 실패했으면 비움
    /* 직전 자료를 다시 쓸지는 AI 가 판단(12/28 ChatGPT HOLD #922 — 화면이 질문 낱말로 '같은 조건'을 짐작해 직전 조회를 스스로 다시 부르면 지목·면적·가격·기간·지명이 바뀐 질문이나
       이자 계산에도 앞 표가 붙음): 화면은 다시 부르지도 붙이지도 않고, 직전 조회의 조건만 참고(prev_query)로 알려 줌. AI 가 조건이 모두 같다고 보고 도구를 직접 다시 부르면
       다른 호출과 똑같은 검사·표시를 거쳐 표가 붙음. 값은 넣지 않음(다시 부르지 않은 숫자가 숫자 확인을 통과하지 않게) */
    /* 개인정보: 다음 턴 자료(ctxOf)와 같은 허용 목록 — 허용 밖 칸(단지 객체·지번 등)이 하나라도 있으면 전체 조건을 말해 줄 수 없으므로 알려 주지 않음 */
    const prevQuery = () => { const p = PREV[0], a = {}; if (!p) return null;
      for (const k of Object.keys(p.args || {})) { const v = p.args[k]; if (v == null || v === '') continue; if (k !== 'no' && (typeof v === 'number' || typeof v === 'boolean')) a[k] = v; else if (typeof v === 'string' && (CTX_OK[k] || k === 'use') && SAFE(v) === v) a[k] = v; else return null; }
      return { tool: p.tool, args: a, use: '가장 최근 답에서 조회한 조건이에요(값이 아니라 참고). 지금 질문이 이 자료로 답할 질문이고 지역·동·종류·거래·기간·지목·면적·가격 조건이 하나도 바뀌지 않았을 때만, 이 도구를 이 조건 그대로 직접 다시 불러 그 결과로 답하세요. 하나라도 바뀌었으면 바뀐 조건으로 새로 부르고, 이 자료와 상관없는 질문(이자·세금 계산 등)이면 쓰지 마세요. 새 조건의 자료가 없으면 없다고 밝히고 앞 자료로 대신하지 마세요' }; };
    /** AI 가 직전 조회를 그대로 다시 부른 것인지(기간까지 같은 조건) — 이번 말에 기간 낱말이 없어도 직전 기간을 지우지 않게 */
    const samePrev = (name, args) => { const c = a => JSON.stringify(Object.keys(a || {}).filter(k => a[k] != null && a[k] !== '').sort().map(k => [k, a[k]])); return PREV.some(p => p.tool === name && c(p.args) === c(args)); };
    const PREV_T = /^(area_trades|region_lease|nonres_rank|region_rank|budget_search|recent_trades|market_lookup|comm_price|trade_volume|building_price|price_check)$/;
    /* 이 대화에서 찾은 후보(단지 이름 → 도구 값) — 세금·비용 도구의 가격·면적·전세는 이 값으로(7차 운영 V-G1#3: 엑스포 매매 5억 3,600만 원 대신 예산 6억을 넣어 계산).
       화면 안에만(저장·전송 안 함 — 다음 턴 자료에는 이름·가격·면적·전세 대표값 요약만) */
    const CANDS = new Map();
    /* 이름 없는 건물(지번 이름)은 다음 턴 자료에서 지번이 가려지므로 '지번건물N' 표로 넘기고 지번은 이 화면에만 — lot_lookup 이 그 표를 받으면 화면이 원래 지번으로 바꿔 조회(운영 시험 JB-5#2) */
    const LOTREF = {}; let lotK = 0;
    const lotTok = it => { const k = Object.keys(LOTREF).find(t => LOTREF[t].jibun === it.name && LOTREF[t].dong === it.dong); if (k) return k; if (lotK >= 60) return ''; const t = '지번건물' + (++lotK); LOTREF[t] = { jibun: String(it.name), dong: String(it.dong || ''), code: /^\d{5}$/.test(String(it.code || '')) ? String(it.code) : '' }; return t; };
    let LASTRANK = [];   // 직전 답의 순위 줄(nonres_rank·region_rank — 지번 가림) — '그중' 이어 묻기 후보
    let LASTC = [];   // 가장 최근 후보 찾기 결과의 후보 순서(후보 전부 계산 — closing_costs all)
    const candPut = results => (results || []).forEach(x => { if (!x || x.tool !== 'budget_search' || !x.r || !x.r.value || !Array.isArray(x.r.value.items)) return; LASTC = x.r.value.items.filter(it => it && typeof it.apt === 'string' && +it.price > 0).map(it => it.apt.trim());
      x.r.value.items.forEach(it => { if (!it || typeof it.apt !== 'string' || !(+it.price > 0)) return; const k = it.apt.trim(); const prev = CANDS.get(k);
        CANDS.set(k, { apt: k, dong: it.dong || '', code: it.code || '', price: +it.price, area: +it.area || undefined, jeonse_med: it.jeonse_med != null ? +it.jeonse_med : undefined, jr_pct: it.jr_pct != null ? +it.jr_pct : undefined, one: it.jeonse_one && +it.jeonse_one.dep > 0 ? +it.jeonse_one.dep : undefined, dup: !!(prev && (prev.dong !== (it.dong || '') || prev.code !== (it.code || ''))) }); }); });
    const candLine = () => { const a = [...CANDS.values()].filter(c => !c.dup).slice(-10); return a.length ? '이 대화의 후보(도구 값 — 세금·비용 계산은 이 가격·면적·전세로): ' + JSON.stringify(a.map(c => ({ apt: SAFE(c.apt), dong: c.dong ? SAFE(c.dong) : undefined, area: c.area, price: c.price, jeonse_med: c.jeonse_med, jr_pct: c.jr_pct }))) + JRANK(a) : ''; };
    /* 전세가율 순위(12/25 점검 #654-7 '그 중에 전세가율 낮은 곳은?' → 표에는 대림 54%인데 본문 '대림 약 60%'·더 낮은 대동타운 54%·두산1차 55% 를 두고 엉뚱한 곳):
       표의 전세가율(jr_pct, 단지 자료 어림)로 미리 줄 세워 넘김 — AI 가 순위·값을 표와 같게 쓰도록. 실제 신규 전세 기준 비율(전세 중간값 ÷ 매매)은 따로 */
    const JRANK = a => { const j = a.filter(c => c.jr_pct > 0).sort((x, y) => x.jr_pct - y.jr_pct); if (j.length < 2) return '';
      const real = a.filter(c => c.jeonse_med > 0 && c.price > 0).map(c => ({ apt: c.apt, p: Math.round(c.jeonse_med / c.price * 1000) / 10 })).sort((x, y) => x.p - y.p);
      return `\n후보 전세가율 낮은 순(표와 같은 값 jr_pct — 순위·값은 이대로): ${j.map(c => `${SAFE(c.apt)} ${c.jr_pct}%`).join(' < ')}` + (real.length >= 2 ? `\n(참고: 같은 평형 신규 전세 중간값 ÷ 매매 = 실거래 기준 비율 낮은 순: ${real.map(x => `${SAFE(x.apt)} ${x.p}%`).join(' < ')} — 이 값을 쓰면 '실거래 신규 전세 기준'이라고 밝힘)` : ''); };   // 직전 답의 { key: 답 앞부분, ctx: 도구·조건·후보 요약 } — 이 대화 화면 안에서만(저장 안 함)
    /** 도구 결과 → 다음 턴에 넘길 짧은 사실(도구·인자·머리말·후보 6곳 핵심 값) */
    const CTX_OK = { area_min: 1, area_over: 1, area_max: 1, area_under: 1, price_min: 1, price_max: 1, gfa_max: 1, kkoma: 1, jimok: 1, limit: 1, offset: 1, deal: 1, kind: 1, region: 1, dong: 1, gu: 1, code: 1, max: 1, min: 1, area: 1, sort: 1, n: 1, topic: 1, metric: 1, price: 1, houses: 1, mode: 1, status: 1, jr_min: 1, jr_max: 1, gap_max: 1, deposit_max: 1, rent_max: 1, name: 1, zone: 1, zones: 1, period: 1, budget: 1, station: 1, over85: 1, first: 1, type: 1, own: 1, jeonse: 1, apt: 1 };   // no(번호) 칸은 넘기지 않음(독립 검증 05:33 — 필요 없는 칸 제거)
    /* ctx 글자 값 공통 정리(독립 검증 5차 판정: 후보 no·apt·name·단지 문자열 경로 재점검) — 사용자 글이 섞여 들어와도 다음 턴 요청에 개인정보가 나가지 않게 */
    const SAFE = z => safe0(String(z));
    const SAFE0 = z => mask(String(z)).replace(/(산\s*)?\d+\s*-\s*\d+|(산\s*)?\d+\s*(번지|호)|\d{3,4}\s*호/g, '○').slice(0, 90);
    const safe0 = z => { const D = []; const t = String(z).replace(/\b((?:19|20)\d\d)([.\-/])(0?[1-9]|1[0-2])\2([0-3]?\d)\b/g, m => { D.push(m); return `\u0002${D.length - 1}\u0002`; });   // 날짜(2026-11-21)는 지키고 그 밖의 번지·동호수만 가림(독립 검증 05:33: 계약일을 ○로 훼손)
      return mask(t).replace(/(산\s*)?\d+\s*-\s*\d+|(산\s*)?\d+\s*(번지|호)|\d+\s*동\s*\d+\s*호?|\d{3,4}\s*호/g, '○').replace(/\u0002(\d+)\u0002/g, (m, i) => D[+i]).slice(0, 40); };
    const ctxOf = results => results.filter(x => x && x.r && x.r.ok && x.tool).slice(0, 8).map(x => {   // 8개까지(6차 재확인 J4#3: 후보 3곳 부대비용 + 검색 + 거래 조회에서 4개로 자르면 세 번째 후보 세액이 빠져 '확인된 자료 없음')
      const v = x.r.value || {}, its = Array.isArray(v.items) && x.tool !== 'closing_costs' ? v.items.slice(0, 6).map(it => { const o = {}; if (it && it.no_name && typeof it.name === 'string' && it.name) { const tk = lotTok(it); if (tk) { o.name = tk; o.no_name = 1; } } ['code', 'gu', 'dong', 'apt', 'name', 'kind', 'band', 'area', 'price', 'dep', 'rent', 'jr_pct', 'jeonse_est', 'gap_est', 'jeonse_med', 'jeonse_n', 'jeonse_renew', 'jeonse_renew_n', 'jeonse_unk_n', 'jeonse_from', 'jeonse_to', 'jeonse_at', 'gap_real', 'built', 'hh', 'at', 'trades6'].forEach(k => { const z = it[k]; if (z == null || z === '') return; if (k === 'name' && o.name) return; if (typeof z === 'number') { if (Number.isFinite(z)) o[k] = z; } else if (typeof z === 'string') o[k] = SAFE(z); }); return o; }) : null;   // 글자 값은 모두 SAFE(전화·주민번호·메일·번지·동호수 가림 · 40자) — 숫자·글자 외(객체)는 넣지 않음
      /* 개인정보(독립 검토 12/25 01:33 P0): 다음 턴 AI 요청에는 허용 목록의 칸만 — 지역·종류·조건 값(글자·숫자)뿐, 중첩 값(단지 객체·지번·호수)은 단지 이름만 */
      const a = {}; Object.keys(x.args || {}).forEach(k => { const v = x.args[k]; if (!CTX_OK[k]) return; if (v == null) return; if (typeof v === 'number' || typeof v === 'boolean') a[k] = v; else if (typeof v === 'string') a[k] = SAFE(v); });
      if (x.args && x.args.danji && typeof x.args.danji === 'object' && typeof x.args.danji.apt === 'string') a.danji = { code: /^\d{5}$/.test(String(x.args.danji.code || '')) ? String(x.args.danji.code) : undefined, dong: typeof x.args.danji.dong === 'string' ? SAFE(x.args.danji.dong).slice(0, 12) : undefined, apt: SAFE(x.args.danji.apt) };   // 단지 이름·시군구 코드·동만(지번·호수 없음) — 다음 턴에 recent_trades 를 바로 부를 수 있게
      /* 단지 하나 결과(recent_trades 등)의 핵심 값 — 매매 중간값·같은 평형 전세·전세가율·세액 합계(5차 뒤 운영 J2 3번째 턴: 직전 답의 전세 중간값이 자료에 없어 AI 가 단지를 다시 찾다 왕복이 끝나던 것) */
      const kv = {}; if (!its && x.tool !== 'parcel_info') { ['apt', 'band', 'area', 'price', 'at', 'jeonse', 'jeonseAt', 'total', 'acq_total'].forEach(k => { const z = v[k]; if (typeof z === 'number' && Number.isFinite(z)) kv[k] = z; else if (typeof z === 'string' && z && z.length <= 20) kv[k] = SAFE(z); }); if (v.jeonseRatio && Number.isFinite(+v.jeonseRatio.pct)) kv.jr_pct = +v.jeonseRatio.pct; if (v.cash && typeof v.cash === 'object') ['jeonse', 'gap', 'cash_with_acq', 'cash_with_all'].forEach(k => { if (Number.isFinite(+v.cash[k])) kv[k] = +v.cash[k]; }); }   // 전세 끼고 필요한 현금(closing_costs cash — 도구가 더한 값)
      /* 순위 결과(nonres_rank·region_rank)는 items 가 아니라 rows(줄 글) — 다음 턴 '1위·2위 비교'·'그 매입가로 수익률' 에 후보 값이 남도록 앞 10줄(줄마다 140자, 가린 지번 그대로)을 넘김(운영 v2 12/26 화순 10턴 — '후보 상세 숫자가 없어 순위를 다시 제시할 수 없어요') */
      /* region_lease 구·군별 줄도(8회차 qb05-4 — '연 수익률 계산식' 이어 묻기에 직전 답의 구별 총수익률이 빠져 '자료가 확인되지 않았어요') */
      const rl = !its && /^(nonres_rank|region_rank|region_lease)$/.test(x.tool) && Array.isArray(v.rows) ? v.rows.slice(0, 10).map(l => mask(String(l)).replace(/(산\s*)?\d+\s*-\s*\d+|(산\s*)?\d+\s*(번지|호)|\d{3,4}\s*호/g, '○').replace(/\s*—\s*(현황|확인할 점):[^\n]*$/, '').slice(0, 140)) : null;
      if (rl && rl.length) return `${x.tool} ${JSON.stringify(a)} → ${mask(String(v.head || '')).slice(0, 160)} · 줄(도구 값 — 순위·금액은 이대로): ${rl.join(' | ')}${x.tool === 'region_lease' ? ' · (이 값을 다시 말하려면 이번 턴에 region_lease 를 같은 인자로 다시 부르세요 — 숫자 확인은 이번 턴 도구 값으로 해요)' : ''}`;   // 9회차 이어 묻기 6턴: 직전 줄만 보고 도구 없이 답하면 숫자 확인에서 문장(지역 포함)이 빠짐
      return `${x.tool} ${JSON.stringify(a)} → ${(x.tool === 'parcel_info' ? '' : mask(String(v.head || (x.r.basis || [])[0] || '')).replace(/(산\s*)?\d+\s*-\s*\d+|(산\s*)?\d+\s*(번지|호)|\d+\s*동\s*\d+\s*호?|\d{3,4}\s*호/g, '○')).slice(0, 160)}${Object.keys(kv).length ? ' · 값 ' + JSON.stringify(kv) : ''}${its ? ' · 후보 ' + JSON.stringify(its) : ''}${v.all && Array.isArray(v.rows) ? ' · 후보 전부 계산(도구 값) ' + JSON.stringify(v.rows.slice(0, 20).map(r0 => { const o1 = (v.owns && v.owns[0] && v.owns[0].own) || 'none', b = (r0.by_own || {})[o1] || {}; return { apt: SAFE(r0.apt), price: r0.price, gap: r0.gap, own: o1, cash_with_acq: b.cash_with_acq, cash_with_all: b.cash_with_all, acq_total: b.acq_total }; })) : ''}${v.gap_rank && typeof v.gap_rank === 'object' ? ' · 갭 순위(도구 계산 — 신규 전세 대표값 있는 후보만) ' + JSON.stringify({ ranked_n: v.gap_rank.ranked_n, of: v.gap_rank.of, total_found: v.gap_rank.total_found, one_case_n: v.gap_rank.one_case_n, none_n: v.gap_rank.none_n, top: (v.gap_rank.top || []).map(g => ({ apt: SAFE(g.apt || ''), area: g.area, price: g.price, jeonse_med: g.jeonse_med, jeonse_n: g.jeonse_n, gap_real: g.gap_real })) }) : ''}`;   // 이어 묻기 '그중 제일 적게 드는 곳은?'(독립 검증 08:33 V-G4#2) — 후보 6곳 요약만으로 비교하지 않게
    }).join('\n').slice(0, 2400);
    /* AI 장애 안내(v1 대체 답 앞에 붙임): 다시 보내도 같은 이유(한도·예산·꺼짐)면 [다시 시도] 없이 이유만 */
    /* AI 실패 안내(규칙 답 없음) — 한도·꺼짐(again 아님)은 [다시 시도] 없이 화면 바로가기만 */
    const AVW = () => root.JDJ_AVIEW || (typeof require === 'function' ? (() => { try { return require('./asst-view.js'); } catch (e) { return null; } })() : null);
    const FAIL_WHY = { timeout: '답을 만드는 데 시간이 너무 오래 걸렸어요.', rounds: '자료를 여러 번 확인하다 시간이 모자랐어요.', empty: 'AI가 빈 답을 보냈어요.', num: 'AI 답의 숫자가 집예보 자료와 맞지 않아 보여 드리지 않았어요.', bad: 'AI 답 형식이 올바르지 않았어요.', net: '인터넷 연결이 끊겼어요.', offline: '인터넷 연결이 끊겼어요.' };
    const failMsg = (why, text, t) => { const w = String(why || 'fail'), again = !/^(budget|limit|pubcap|pubday|day|dev|testday|betacap|stop|nocode|code|consent|nokey|nolive|off)$/.test(w);
      const V = AVW(), links = V && V.shortcuts ? V.shortcuts([], String(t || text || ''), E) : [];
      const say = again ? `AI 답을 만들지 못했어요. ${FAIL_WHY[w] || 'AI 연결이 잠시 원활하지 않았어요.'} 아래 [다시 시도]를 누르면 같은 질문을 AI에 다시 보내요.` : '지금은 오늘 AI 사용 한도에 닿아 AI 답을 만들지 못했어요. 잠시 뒤 다시 물어 주세요.';
      return { who: 'bot', hy: { kind: 'ai', v2: 1, fail: 1, t: say + (links.length ? ' 같은 자료는 아래 화면에서 바로 볼 수 있어요.' : ''), links, asOf: [], src: [], quick: again ? [['^ai:' + String(text || '').slice(0, 300), '다시 시도']] : undefined, outage: w } }; };
    /** 글 속 동 이름 → { region, dong } ('청담동에서'·'청담동 근처에'처럼 조사가 붙은 것도) */
    const placeIn = x => regionFix(String(x || '').replace(/(동|읍|면)(?=(?:인데|이야|이에요|예요|에|은|는|이|쪽|근처|주변|살))/g, '$1 '));
    const dongEq = (a, b) => { const n = x => String(x || '').replace(/\d+(?=동|가)/g, '').replace(/제(?=\d)/g, ''), p = n(a), q = n(b); return !!p && !!q && (p === q || p.indexOf(q.replace(/동$/, '')) === 0 || q.indexOf(p.replace(/동$/, '')) === 0); };
    /** 글에 적힌 곳 모두(비교 질문 '청담동과 상계동'·'청담동 및 상계동'·'청담동 상계동') → [{ region, dong }].
        잇는 말을 하나씩 정하지 않고 낱말마다 읽음: 시·군·구가 나오면 그다음 동은 그 안에서, 동이 없이 다음 시·군·구가 나오면 구 전체 */
    const placesOf = (x, gx) => { const out = [], add = z => { if (z && z.region && !out.some(o => o.region === z.region && o.dong === z.dong)) out.push(z); };
      const W = String(x || '').replace(/([동읍면구시군가])(?=(?:이랑|랑|하고|와|과|및|보다|대비|에서|에|은|는|이|의|쪽|근처|주변|,|·|\/)(?:\s|$|[가-힣]))/g, '$1 ').split(/[\s,·/()?!.~]+/).filter(Boolean); let cur = '', open = false, prev = '';
      W.forEach(w => { const isG = /(?:시|군|구)$/.test(w) || /^(?:세종)$/.test(w), isD = /(?:동|읍|면|\d가)$/.test(w);
        if (isG) { const g = gx(w) || (prev ? gx(prev + ' ' + w) : ''); if (g && g !== cur) { if (open) add({ region: cur, dong: '' }); cur = g; open = true; } }
        else if (isD) { const p = (cur && placeIn(cur + ' ' + w)) || placeIn(w); if (p) { if (open && cur !== p.region) add({ region: cur, dong: '' }); add(p); cur = p.region; open = false; } }
        prev = w; });
      if (open) add({ region: cur, dong: '' });
      if (!out.length) { const p = placeIn(x), g = p ? '' : gx(x); add(p || (g ? { region: g, dong: '' } : null)); }
      return out; };
    /** 질문에 '…아파트 말고 이름이 있는 단지'가 적혔는지(지역·면적·시세 말을 빼고 남는 이름) */
    const danjiSaid = x => String(x || '').replace(/[가-힣]{1,6}(?:특별시|광역시|특별자치시|특별자치도|시|군|구|읍|면|동|리|역)(?=\s|$|에|의|은|는|쪽|근처|주변)/g, ' ').replace(/서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주/g, ' ').split(/[\s,.?!~]+/)
      .some(w => /(?:아파트|단지|차|자이|래미안|푸르지오|힐스테이트|캐슬|아이파크|더샵|이편한세상|e편한세상)$/.test(w.replace(/(?:이|가|은|는|의|을|를)$/, '')) && !/^(?:아파트|단지|이\s*단지|주상복합아파트|신축아파트|구축아파트|재건축아파트|대단지|소단지)$/.test(w.replace(/(?:이|가|은|는|의|을|를)$/, '')));
    /** '여기 근처·내 주변·지금 있는 곳'(대표 12/29 21:56 — 청담동에서 '여기 근처 아파트 40평대 시세'를 묻자 예전 대화의 노원구로 답함):
        집예보는 휴대폰 위치를 받지 않으므로 어디인지 알 수 없음 → 예전 대화의 지역으로 짐작하지 않고 되물음(AI 를 부르지 않음, 비용 0원). 방금 말한 지역·관심 지역은 단추로.
        질문에 장소가 있거나('여기 청담동인데') 사용자가 가장 최근에 '지금 ○○에 있어'라고 말했거나 방금 받은 소식 카드를 두고 한 말이면 그대로 AI 로 */
    const HERE = /(?:내가|제가|나|저)\s*(?:지금\s*)?있는\s*(?:곳|데|동네)|(?:여기|요기|이\s*곳)\s*(?:에서|서)?\s*(?:제일\s*|가장\s*)?(?:근처|주변|인근|부근|가까운|가까이|일대)|(?:내|제|나|우리)\s*(?:근처|주변|인근|위치)|(?:지금|현재)\s*(?:내\s*|제\s*)?(?:위치|있는\s*(?:곳|데|동네)|계신\s*(?:곳|데))/;
    const HERE0 = /(?:^|\s)이\s*(?:근처|주변|인근|부근)/;   // '이 주변'은 앞 이야기를 잇는 말일 수 있어 대화의 첫 질문일 때만 되물음
    /* 지금 그곳에 있다는 말만('나는 노원구에 아파트가 있어'는 가진 집 이야기 — ChatGPT #976) */
    const HERE_AT = { test: u => /(?:지금|현재|여기)[^.?!\n]{0,14}(?:에\s*(?:있|와\s*있|왔|도착)|(?:동|구|시|군|읍|면|역)\s*(?:이야|야|이에요|예요|입니다|인데))/.test(u) && !/(?:있지\s*않|있지는\s*않|안\s*있|없|아니|아닌|떠났|나왔|나와\s*있)/.test(u) && !/(?:가고|가는|갈|이동|찾고|보고)\s*(?:있|중|거|게|려)/.test(u) && !/(?:아파트|집|주택|빌라|오피스텔|상가|건물|땅|토지|매물|회사|부모님?|친구|아이)(?:이|가|은|는|도|을|를)?\s*(?:[가-힣\d]{1,3}\s*(?:채|개|곳)\s*)?(?:있|나와|인데|이야)/.test(u) };
    const CMP = /[가-힣0-9]+(?:\s+[가-힣0-9]+)?\s*(?:이?랑|와|과|하고|보다|처럼|만큼|말고|대비)\s*(?=비슷|같|비교|싼|비싼|저렴|견주|다른|더|$)/g;   // '노원구랑 비슷한'의 노원구는 견줄 곳이지 있는 곳이 아님
    function hereAsk(t, info, text, hst) {
      if (leanOn()) return null;   // 새 구조: 뜻은 AI 가 읽고(place_src=here), 화면은 조회 때 근거만 봄
      const m0 = HERE.exec(t) || (((info && info.turns) || []).some(x => x && x.t && x.r === 'u' && x.t !== t && x.t !== text) ? null : HERE0.exec(t)); if (!m0) return null;
      const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); if (!G0 || !G0.extract) return null;
      const cx = { sgg: E.sggList || [], sido: E.sidoList || [] };
      const placeOf = x => { const s = String(x || ''), rf = placeIn(s); if (rf) return `${rf.region} ${rf.dong}`; let e = null; try { e = G0.extract(s, cx); } catch (er) { e = null; }
        return e && e.region ? `${e.region.sido || ''} ${e.region.name || ''}`.trim() : e && e.cityChoice && e.cityChoice.name ? String(e.cityChoice.name) : e && e.sido ? String(e.sido) : ''; };
      const t1 = t.replace(CMP, ' '); if (placeOf(t1) || /[가-힣A-Za-z0-9]{2,}(?:역|동|읍|면|리|구|아파트\s*(?:근처|주변))(?=\s|$|[,.]|인데|이야|에|근처|주변)/.test(t1.replace(m0[0], ' '))) return null;
      const T0 = (info && info.turns || []).filter(x => x && x.t), lb = T0.filter(x => x.r !== 'u').pop(); if (lb && lb.k === 'card') return null;
      const us = (Array.isArray(info && info.users) && info.users.length ? info.users : T0.filter(x => x.r === 'u').map(x => x.t)).map(String).filter(x => x && x !== t && x !== text).slice(-40).reverse();
      let said = ''; for (const u of us) { const p = placeOf(u); if (!p) continue; if (HERE_AT.test(u)) return null; said = p; break; }
      const short = p => String(p).replace(/^(서울)특별시|^(부산|대구|인천|광주|대전|울산)광역시/, (m, a, b) => a || b), put = p => t.replace(m0[0], `${short(p)} 근처`).replace(/근처\s*에\s*있는/, '근처');
      const L = [], add = (p, lab) => { const s = short(p); if (s && !L.some(x => x[2] === s)) L.push(['^ai:' + put(p).slice(0, 280), lab(s), s]); };
      if (said) add(said, s => `방금 이야기한 ${s}`);
      (Array.isArray(info && info.areas) ? info.areas : []).slice(0, 3).forEach(p => add(String(p), s => `관심 지역 ${s}`));
      const say = `지금 계신 곳이 어디인지 알려 주세요. 집예보는 휴대폰 위치를 받지 않아서 '${m0[0].trim()}'가 어느 동네인지 알 수 없어요.\n\n'강남구 청담동'처럼 동네 이름만 적어 주시면 바로 이어서 답해 드릴게요.`;
      return { msgs: [{ who: 'bot', hy: { kind: 'ai', v2: 1, here: 1, t: say, links: [], asOf: [], src: [], quick: L.length ? L.map(x => [x[0], x[1]]) : undefined } }], hst: hst || null, trace: { v2: 1, here: 1, live: false, tools: [], won: 0 } };
    }
    const MAN_KEYS = { exp: 1, deposit: 1, dep: 1, rent: 1, jeonse: 1, price: 1, price_min: 1, price_max: 1, min: 1, max: 1, salep: 1, acqp: 1, cash: 1, income: 1, debt: 1, loan: 1, sale: 1, buy: 1 };
    /* 사용자 조건 대조(ChatGPT P0 12/26 #612 8086818928·8086703422 — 모든 도구 공통):
       ① 금액 상한: 사용자가 가장 최근에 말한 금액이 상한('N억으로·이하·짜리')이면 AI 가 다른 상한(84,500 등 — 지어낸 소득·assume '경우별'로 넓힘)을 넣어도 사용자 값으로. '현금·가진 돈 N억'이면 자기 돈이라 그대로.
          assume(가정 글)은 조건 근거가 아님 — 사용자가 말하지 않은 소득·현금·주택 수가 든 assume 은 뺌
       ② 지역: 사용자가 가장 최근에 말한 지역(좁히기 '유성구로' 포함)과 AI 지역이 다르면(다른 시·군·구, 더 넓은 시·도, 같은 이름 다른 곳) 계산하지 않고 AI 에 다시 해석하게(region_conflict) — 규칙이 답하지 않음
       ③ '그중에·거기서' 이어 묻기에 새 후보 검색을 부르면 직전 후보 목록으로 답하게(use_cands — '그중 제일 싼 곳'이 지역 전체 최저로 바뀌던 r1) */
    /* 이어 묻기 조건(대표 12/27 개발 순서 1 · P0 x06 2턴 '보증보험 들 수 있어?' — 앞 턴의 미추홀구 주안동·빌라·매매 2억·전세 1억 9천을 잃고 '추가 확인이 필요해요'로만 답하던 것):
       사용자가 이 대화에서 말한 지역·종류·금액(역할별 가장 최근 값)을 한 줄로 AI 에 넘김(직전 답의 집예보 자료 맨 앞) — 모든 유형 공통(값의 출처 = 사용자 말, 규칙이 답하지 않음. 조건표·기억한 조건(v1 칸)은 쓰지 않음) */
    const OPEN_Q = /(추천|어디|괜찮|좋을까|좋아\?|살\s*만|투자|골라|볼\s*수\s*있|볼\s*만|어떤\s*곳|어느\s*곳|후보|순위|top|베스트)/i;   // 열린 질문(추천·어디·투자 괜찮을까)
    const APER = root.JDJ_APERIOD || (typeof require === 'function' ? (() => { try { return require('./asst-period.js'); } catch (e) { return null; } })() : null);
    const AFX = () => root.JDJ_FACTS || (typeof require === 'function' ? (() => { try { return require('./asst-facts.js'); } catch (e) { return null; } })() : null);
    const BJDX = () => root.JDJ_BJD || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null);
    const PERIOD_RX = /(\d+\s*(개월|달|년|주)|올해|작년|재작년|지난\s*(해|달)|이번\s*달|한\s*달|반\s*년|일\s*년|두\s*해|세\s*해|분기|기간|전부|전체\s*기간|\d{4}\s*년)/, PERIOD_SAID = { test: x => (APER ? APER.said(x) : PERIOD_RX.test(String(x || ''))) };   // '최근 열두 달·일곱 달·이십사 개월' 같은 한글 수사도(ChatGPT #914 HOLD — AI 의 months 를 지워 3개월 자료로 답하던 것)
    // 사용자가 기간을 말했는지(기간 공통 규칙 — 말하지 않으면 3개월·5건 미만 1년)
    const COND_KO = { price: '매매가', dep: '전세 보증금', wdep: '월세 보증금', wrent: '월세', cash: '현금', income: '연소득', acqp: '산 값', salep: '팔 값', pub: '공시가격', dbal: '기존 대출' };
    const won0 = v => { const m = Math.round(+v || 0), e = Math.floor(m / 1e4), r0 = m % 1e4; return e && r0 ? `${e}억 ${r0.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r0.toLocaleString('ko-KR')}만 원`; };
    const wonK = v => { const m = Math.round(+v || 0), e = Math.floor(m / 1e4), r0 = m % 1e4; return e && r0 ? `${e}억 ${r0.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r0.toLocaleString('ko-KR')}만 원`; };
    function condOf(t, uAll) {
      const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); if (!G0 || !G0.extract) return '';
      const cx = { sgg: E.sggList || [], sido: E.sidoList || [] }, fx = x => (G0.spokenFix ? G0.spokenFix(String(x || '')).text : String(x || ''));
      const sents = [t].concat((uAll || []).slice(-8).reverse()).map(String), got = {}, order = []; let kind = '', place = '';
      for (const sn of sents) { let e = null; try { e = G0.extract(fx(sn), cx); } catch (er) { e = null; }
        ((e && e.moneys) || []).forEach(m => { const k = m.role === 'dep' && e.deal === 'wolse' ? 'wdep' : m.role; if (COND_KO[k] && got[k] == null && +m.v > 0) { got[k] = +m.v; order.push(k); } });
        if (!kind) { const ks = typesIn(sn, ''); if (ks.length) kind = ks[0]; }
        if (!place) { const rf = regionFix(sn); if (rf) place = `${rf.region} ${rf.dong}`; else if (e && e.region && e.region.name) place = `${e.region.sido || ''} ${e.region.name}`.trim(); } }
      if (!place && talkRegion) place = talkRegion;
      if (!order.length && !kind) return '';
      const parts = [place ? `지역 ${SAFE(place)}` : '', kind ? `종류 ${TYPE_KO[kind] || kind}` : ''].concat(order.map(k => `${COND_KO[k]} ${wonK(got[k])}`)).filter(Boolean);
      const jr = got.price > 0 && got.dep > 0 && got.dep <= got.price * 2 ? Math.round(got.dep / got.price * 1000) / 10 : null;
      return `사용자가 이 대화에서 말한 조건(가장 최근 값): ${parts.join(' · ')}${jr != null ? ` · 보증금 ÷ 매매가 ${jr}%` : ''}\n` +
        '이어 묻는 말이면 이 조건(지역·종류·금액)을 그대로 이어 쓰고 첫 문장에 밝힌 뒤, 이 값으로 판단할 수 있는 기준(예: 전세보증 가입은 보증금이 주택가격의 90% 이하 · 깡통전세 신호 전세가율 90% 이상 · 대출 비율 상한)과 비교한 결론부터 말해요. 결론을 바꿀 수 있는 확인 사항(공시가격·선순위 채권 등)은 결론 뒤에. "추가 확인이 필요해요"만으로 끝내지 않아요. 합계·차액·나눗셈(예산 ÷ 3.3㎡당 = 평수, 매매가 + 취득세)은 직접 셈하지 말고 calc_card 식으로, 3.3㎡당 값은 앞 답의 대표값(가운데값 — 기간·건수와 함께)을 쓰고 가장 비싼·싼 개별 값으로 하지 않아요(필요하면 범위로). 계산식·공식만 물어도 직전 답 자료에 쓸 숫자가 있으면 그 숫자(기간·출처와 함께)를 넣은 예시 한 줄을 붙여요(8회차 qb05-4). 새 주제면 이 조건을 끌고 오지 않아요';
    }
    /** 질문 목적(한 곳에서 판정 — 대표 12/26 공통 규칙 4): 'invest' 투자·갭·임대·수익 · 'live' 실거주·직접 살·내 집 · '' 모름(가장 최근 말부터) */
    function purposeOf(uSents) { for (const x of uSents || []) { const s0 = String(x || ''); if (/(투자|갭|임대\s*(놓|줄|수익)|수익률|세\s*놓|월세\s*받)/.test(s0)) return 'invest'; if (/(실거주|직접\s*살|들어가\s*살|내\s*집\s*마련|우리\s*가족|이사\s*갈)/.test(s0)) return 'live'; } return ''; }
    /* 부동산 종류 판정(④) — 도구·kind → 종류, 사용자 말 → 종류 */
    const TYPE_KO = { apt: '아파트', villa: '빌라(연립·다세대)', offi: '오피스텔', house: '단독·다가구', comm: '상가', bldg: '건물', land: '토지', factory: '공장·창고' };
    const TYPE_HINT = { villa: "region_lease kind='villa'(전세·월세·전세가율) · area_trades kind='villa' · nonres_rank kind='villa'", offi: "region_lease kind='offi' · area_trades kind='offi' · nonres_rank kind='offi'", house: "region_lease kind='house' · area_trades kind='house' · nonres_rank kind='house'", comm: "comm_price · nonres_rank kind='shop'", bldg: "nonres_rank kind='building' · area_trades kind='building'", land: "area_trades kind='land'(jimok) · nonres_rank kind='land' · trade_volume kind='land'", factory: "area_trades kind='factory'(공장·창고 거래 목록) · nonres_rank kind='factory'", apt: "region_rank · area_trades kind='apt' · region_lease kind='apt'" };
    const K2T = { apt: 'apt', villa: 'villa', off: 'offi', offi: 'offi', shop: 'comm', building: 'bldg', factory: 'factory', land: 'land', house: 'house', house_rent: 'house', rent: 'apt', jeonse: 'apt', presale: '', bunyang: '', ipju: '' };
    const TYPE_OF = { region_rank: 'apt', price_trend: 'apt', recent_trades: 'apt', danji_compare: 'apt', nonres_rank: a => K2T[String(a.kind || '')] || '', trade_volume: a => K2T[String(a.kind || '')] || '',
      area_trades: a => K2T[String(a.kind || '')] || '', region_lease: a => K2T[String(a.kind || '')] || '', budget_search: a => K2T[String(a.kind || 'apt')] || '',
      /* 취득세도 종류 대조(5회차 qb06-5 '관평동 구분상가 한 호실 취득세' → 1주택 세율 카드 290만): 건물(building)은 공장·창고에도 쓰므로 대조하지 않음 */
      acq_tax: a => ({ apt: 'apt', villa: 'villa', dandok: 'house', dagagu: 'house', offi: 'offi', comm: 'comm', land: 'land', farmland: 'land' })[String(a.kind || 'apt')] || '' };
    const TYPE_W = [[/(빌라|다세대|연립)/, 'villa'], [/오피스텔/, 'offi'], [/(단독\s*주택|단독|다가구|전원\s*주택)/, 'house'], [/(상가|점포)/, 'comm'], [/(꼬마\s*빌딩|빌딩|통\s*건물|건물)/, 'bldg'], [/(토지|땅|임야|농지|나대지|지목\s*['‘’"]?대(?=인|이|['‘’"]|\s|$)|대지(?!\s*(?:\d|면적|지분|권|평당|단가|대비|가격|값|·|,|\/|와|과|랑|도\s|및)))/, 'land'], [/(공장|창고)/, 'factory'], [/(아파트|단지)/, 'apt']];
    /* 부정·전환(#612 ChatGPT P0 12/26 '대구 수성구 아파트 말고 빌라 매매'): 'X 말고·빼고·제외·대신·아니고·아닌' 의 X 는 뺌 · 'X에서 Y로(바꿔)' 는 Y 만 · 비교('X랑 Y 비교')는 둘 다 */
    const NEG_AFTER = /^\s*(?:은|는|이|가|을|를)?\s*(?:말고|말구|빼고|빼면|제외|대신|아니고|아니라|아닌|말곤|말고는)|^\s*(?:수익률?|시세|가격|자료|통계|값|대출|세금)?\s*(?:와|과|랑|이랑|하고|는|은)\s*(?:섞지|섞|헷갈리지|혼동하지|따로|구분)/;   // 8회차 qb05-5 '상가 수익률과 섞지 말고' — 종류가 상가로 바뀌던 것
    /* '대지'는 약한 토지 신호(3회차 qa0106 '통건물 매매 …, 가격·연면적·대지·준공일' — 쉼표로 나뉜 조각의 '대지'(대지면적)를 토지로 읽어 건물 도구를 막던 것):
       목록 속 '·대지·'는 위 정규식에서 빼고, 같은 사용자 말 전체에 다른 종류(건물·공장·상가·단독·빌라·아파트 등)가 있으면 '대지'만으로는 토지로 보지 않음 */
    const WEAK_LAND = /^(대지)$/;
    const strongIn = x => TYPE_W.filter(([re, k]) => k !== 'land' && new RegExp(re.source).test(String(x || ''))).length > 0;
    /* '빌라는 관심 없어'처럼 거절한 종류도 뺌(판정은 단추와 같은 asst-style kindRole 한 곳 — 거절한 종류로 다시 부르라고 하던 것, ChatGPT HOLD #926) */
    const NG = { apt: 'apt', villa: 'villa', offi: 'offi', house: 'house', comm: 'shop', bldg: 'shop', factory: 'factory', land: 'land' };
    const ASR = root.JDJ_ASTYLE || (typeof require === 'function' ? (() => { try { return require('./asst-style.js'); } catch (e) { return null; } })() : null);
    const typesIn = (x, whole) => { const s0 = ASR && ASR.unneg ? ASR.unneg(x) : String(x || ''), out = [], RJ = ASR && ASR.kindRole ? ASR.kindRole(s0).neg : new Set();
      TYPE_W.forEach(([re, k]) => { const g = new RegExp(re.source, 'g'); let m, pos = 0, neg = 0;
        while ((m = g.exec(s0))) { pos++; const after = s0.slice(m.index + m[0].length, m.index + m[0].length + 12);
          if (NEG_AFTER.test(after) || (/^\s*에서\s/.test(after) && /(로|으로)\s*(바꿔|바꾸|갈아|변경|전환|보여|찾아|알려)/.test(s0.slice(m.index)))) neg++; }
        if (pos && neg < pos && !RJ.has(NG[k])) { if (k === 'land' && whole != null) { const ms = s0.match(new RegExp(re.source, 'g')) || []; if (ms.every(w => WEAK_LAND.test(w)) && (strongIn(s0) || strongIn(whole))) return; } out.push(k); } });
      return out; };
    /* 단지(⑤) — 이 대화에서 단지 찾기가 돌려준 단지(value·후보)만. 화면 안에만(전송·저장 안 함) */
    const DJSEEN = new Map(), DJCHK = {};
    const djNorm = x => String(x || '').replace(/[\s()·\-]/g, '').toLowerCase();
    const djKey = d => `${String((d && d.code) || '')}|${djNorm(d && d.apt)}`;
    const djPut = r => { if (!r || !r.value) return; const v = r.value; [v].concat(Array.isArray(v.cands) ? v.cands : []).forEach(d => { if (d && d.code && d.apt) DJSEEN.set(djKey(d), { code: String(d.code), dong: d.dong || '', apt: d.apt }); });
      if (Array.isArray(v.items)) v.items.forEach(d => { if (d && d.code && d.apt) DJSEEN.set(djKey(d), { code: String(d.code), dong: d.dong || '', apt: d.apt }); }); };
    const sggName = c => { const g = (E.sggList || []).find(x => String(x.code) === String(c)); return g ? `${g.sido || ''} ${g.name || ''}`.trim() : ''; };
    /** 사용자가 가장 최근에 말한 지역 → { codes:[시·군·구], sido, said } | null */
    function userRegion(uSents, G0, fx) {
      if (!E.sggList || !G0 || !G0.extract) return null; const cx = { sgg: E.sggList || [], sido: E.sidoList || [] };
      /* 'A 말고 B'·'A 아니고 B'(6회차 qb05 '경기도 광주 말고 전남 쪽 광주광역시야' — 부정한 A 를 사용자 지역으로 잡아 광주광역시 호출을 막음): 부정한 앞부분은 빼고 읽음 */
      const NEG = v => String(v || '');   // 부정한 앞부분 빼기는 guide-core extract 안에서(공용)
      for (const x of uSents || []) { const e = G0.extract(NEG(fx(x)), cx) || {};
        if (!e.region && !e.cityChoice) { const p = placeIn(x), z = p && G0.extract(p.region, cx); if (z && z.region) return { codes: [String(z.region.code)], sido: z.region.sido, said: `${p.region} ${p.dong}` }; }   // 동만 말함('청담동에서') — 앞 대화의 다른 구로 넘어가지 않게
        if (e.region) return { codes: [String(e.region.code)], sido: e.region.sido, said: `${e.region.sido || ''} ${e.region.name || ''}`.trim() };
        if (e.cityChoice && Array.isArray(e.cityChoice.districts) && !e.cityChoice.amb) return { codes: e.cityChoice.districts.map(d => String(d.code)), sido: '', said: String(e.cityChoice.name || '') };
        if (e.sido) return { codes: [], sido: String(e.sido), said: String(e.sido) }; }
      return null; }
    const codeIn = (code, ur, uSents) => {
      const g = (E.sggList || []).find(x => String(x.code) === code) || {};
      if ((uSents || []).some(x => { const f = String(x || '').replace(/\s+/g, ''), nm = String(g.name || '').replace(/\s+/g, ''), st = nm.replace(/(시|군|구)$/, ''); return nm && (f.indexOf(nm) >= 0 || (st.length >= 2 && f.indexOf(st) >= 0)); })) return true;   // 사용자가 그 시·군·구를 직접 말함(비교 질문)
      if (ur.codes.length) return ur.codes.some(c => c === code || (/0$/.test(c) && c.slice(0, 4) === code.slice(0, 4)) || (/0$/.test(code) && code.slice(0, 4) === c.slice(0, 4)));
      const sd = String(g.sido || ''); return !!sd && (sd === ur.sido || sd.indexOf(ur.sido) === 0 || String(ur.sido).indexOf(sd.slice(0, 2)) === 0); };
    const NEAR_RX = /(근처|주변|인근|부근|가까운|역세권|반경|도보|걸어서)/;
    const filled = v => Array.isArray(v) ? v.filter(x => String(x || '').trim()).length > 0 : !!String(v == null ? '' : v).replace(/[\s,·\[\]]/g, '');
    const narrowed = a => !!a && (filled(a.dongs) || filled(a.near) || filled(a.dong) || filled(a.station) || filled(a.commute_to));
    const CAPK = { budget_search: ['min', 'max'], nonres_rank: ['price_min', 'price_max'], region_rank: ['price_min', 'price_max'] };
    function guardArgs(name, args, uSents, t, used) {
      const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); if (!G0) return null;
      const fx = x => (G0.spokenFix ? G0.spokenFix(String(x || '')).text : String(x || ''));
      /* ③ */
      if (/^(budget_search|region_rank|nonres_rank)$/.test(name) && /(그\s*중|그중에|거기서|이\s*중|위\s*후보|목록에서|후보\s*중)/.test(String(t || '')) && (CANDS.size || LASTRANK.length)) {
        /* 순위 목록 뒤 '그중'(4회차 r1-3 '광주 2억 이하 오피스텔' 목록 뒤 '그중에 제일 싼 곳' — 낮은 순으로 새로 찾아 목록 밖 제일오피스텔): 직전 순위 줄도 후보로 */
        return { ok: false, why: 'use_cands', value: { msg: '사용자는 직전 후보 목록 안에서 묻고 있어요 — 새로 검색하지 말고 아래 후보(도구 값) 안에서 고르거나 정렬해 답하세요', cands: [CANDS.size ? candLine() : '', LASTRANK.length ? '직전 순위 목록(도구 값 — 이 안에서만): ' + LASTRANK.join(' | ') : ''].filter(Boolean).join('\n') } }; }
      /* 면적 이하·이상·미만·초과는 asst-req areaCheck 한 곳에서(#934 — 여기서 첫 경계 말로 바꾸면 '60㎡ 미만 말고 84㎡대'의 올바른 84를 덮어씀) */
      /* ① 금액 조건(ChatGPT #612 07:36Z — 1% 허용 오차로 max 50400 이 통과·상한 누락·매매가와 보증금 섞임): 사용자가 말한 조건은 오차 없이 그 값 그대로.
         금액 역할(guide-core extract — 매매가 price·전세 보증금 dep·월세 보증금 wdep)을 나눠, 이 인자에 맞는 역할의 금액만 근거로. 상한을 말했는데 AI 가 빼면 넣음 */
      const CK = CAPK[name];
      if (CK && G0.extract) { const cxm = { sgg: E.sggList || [], sido: E.sidoList || [] };
        const ms0 = uSents.map(x => ({ x, m: ((G0.extract(fx(x), cxm) || {}).moneys || []).filter(m => +m.v > 0) })).find(o => o.m.length);
        if (ms0 && !/(현금|가진\s*돈|자기\s*자본|자기\s*자금|모은\s*돈|자금이|자금은)/.test(ms0.x) && !/억\s*(원\s*)?대|천\s*(만\s*)?(원\s*)?대/.test(ms0.x)) {
          const kd = String(args.kind || ''), dl = String(args.deal || '');
          const roles = name === 'budget_search' ? (dl === 'jeonse' ? ['dep'] : dl === 'wolse' ? ['wdep', 'dep'] : ['price']) : (/^(jeonse|rent)$/.test(kd) ? ['dep', 'price'] : ['price']);
          const vs = ms0.m.filter(m => !m.role || roles.indexOf(m.role) >= 0 || (m.role === 'cash' && !/(현금|가진|자본|자금|모은)/.test(ms0.x))).map(m => +m.v);
          if (vs.length) { const hi = Math.max(...vs), lo = vs.length > 1 ? Math.min(...vs) : null, same = (a, b) => +a === +b;
            const UP = /(이하|까지|이내|미만|안쪽|아래|넘지\s*않|안\s*넘|이면|정도|선|로\s|으로|예산)/.test(ms0.x), DOWN = /(이상|넘는|넘게|부터|초과)/.test(ms0.x);
            if (args[CK[1]] != null && !vs.some(v => same(args[CK[1]], v))) args[CK[1]] = hi;
            if (args[CK[1]] == null && UP && !(DOWN && vs.length === 1)) args[CK[1]] = hi;   // 상한을 말했는데 AI 가 뺀 경우
            if (args[CK[0]] != null && !vs.some(v => same(args[CK[0]], v)) && !DOWN) { if (lo != null) args[CK[0]] = lo; else delete args[CK[0]]; }
            if (DOWN && vs.length === 1 && args[CK[0]] != null && !same(args[CK[0]], vs[0])) args[CK[0]] = vs[0];
            if (DOWN && vs.length === 1 && !UP && args[CK[1]] != null && same(args[CK[1]], vs[0]) && args[CK[0]] == null) { args[CK[0]] = vs[0]; delete args[CK[1]]; }
            /* 하한을 말했는데 AI 가 뺀 경우(#612 ChatGPT P0 12/26 '대구 수성구 아파트 5억 이상' — min 없이 통과 · '2억 이상 3억 이하' — 상한만): 말한 그대로 넣음 */
            if (DOWN && args[CK[0]] == null) { if (vs.length === 1 && !UP) args[CK[0]] = vs[0]; else if (vs.length > 1) { args[CK[0]] = lo; if (UP && args[CK[1]] == null) args[CK[1]] = hi; } } } } }
      /* 기간을 말하지 않았는데 AI 가 months 를 넣음(3회차 s041 '광주 서구 빌라 시세 어때?' — months 12 로 1년 값을 대표값으로): 빼서 도구의 기본 기간 규칙(지도와 같은 3개월 5건 이상, 아니면 1년)으로 */
      if ((name === 'area_trades' || name === 'trade_volume') && APER) { const given = args.months, mo = APER.choose(t, given, samePrev(name, args), !!uSents.offered, args);
        /* 말한 기간 자료를 이미 받은 뒤 같은 곳을 다른 기간으로 더 보는 것은 AI 가 견주려는 것 — 그대로 */
        const rest = a => JSON.stringify(Object.keys(a).filter(k => k !== 'months' && a[k] != null && a[k] !== '').sort().map(k => [k, a[k]])), more = given != null && mo != null && +given !== mo && (used || []).some(u => u && u.tool === name && u.r && u.r.ok && +u.args.months === mo && rest(u.args) === rest(args));
        if (more) { /* 그대로 */ } else if (mo == null) delete args.months; else { args.months = mo; if (given != null && +given !== mo) { uSents.fixedMo = uSents.fixedMo || new Map(); uSents.fixedMo.set(args, `질문의 기간(${APER.label(mo)})으로 조회했어요 — 보낸 값(${given}개월)은 쓰지 않았어요. 답에도 ${APER.label(mo)}로 쓰세요`); } } }   // 거래량도(4회차 s020 '요즘 거래량' — AI 가 months 1 로 한 달 321건만, 기본은 신고 끝난 최근 3개월)
      if (typeof args.assume === 'string' && /(소득|연봉|현금|대출|주택\s*수|무주택|1주택)/.test(args.assume) && !uSents.some(x => /(소득|연봉|월급|현금|가진\s*돈|대출|무주택|주택|채)/.test(x))) delete args.assume;
      /* 단지 찾기에 지역이 비었으면 사용자가 가장 최근 말한 지역을 넣음(평가 2회차 d14 — 제주시 단지를 이름만으로 찾아 서울 목동 단지로) */
      if (name === 'danji_find' && !args.region && E.sggList) { const cx = { sgg: E.sggList || [], sido: E.sidoList || [] }, u0 = uSents.map(x => G0.extract(fx(x), cx)).find(e => e && (e.region || e.sido));
        if (u0) args.region = u0.region ? `${u0.region.sido || ''} ${u0.region.name || ''}`.trim() : String(u0.sido || ''); }
      /* 예산 상한에 가까운 순(12/26 운영 v2 '김천 빌라 1억 5천 이하 있어?' — 낮은 순 800만·1,750만 원 거래만 보여 주던 것): 상한만 말하고 '싼·저렴·최저'를 묻지 않았으면 상한 안에서 높은 순(= 상한에 가까운 순) */
      if (/^(nonres_rank|region_rank)$/.test(name) && args.price_max != null && args.price_min == null && (args.metric === 'lo' || args.metric == null) && !uSents.slice(0, 2).some(x => /(싼|싸게|저렴|최저|낮은|제일\s*작은|가장\s*작은)/.test(x))) args.metric = 'hi';
      /* 판 값(salep)은 사용자가 말한 값만(운영 v2 12/26 '양평 땅 2억에 2021년 5월에 샀는데 나중에 팔면 양도세 얼마?' — AI 가 판 값을 산 값과 같게(2억) 지어내 필요경비만 되묻던 것):
         사용자 글의 금액에 없거나, 산 값과 같은 금액이 글에 한 번만 나왔으면 빼서 도구가 매도가별 경우(cases)로 계산하게 */
      /* 금액 역할(#612 ChatGPT 12/26 21:33 — '2억에 샀고 대출이 1억인데 팔면' 에 salep 1억 허용 · '같은 가격에 팔면' 에 salep 삭제): 숫자가 있는지가 아니라
         그 금액 바로 뒤 말로 역할을 봄 — 판 값 '…에 팔·매도·양도', 산 값 '…에 샀·매입·구입·취득·분양', 그 밖(대출·보증금·전세·월세·경비)은 판 값·산 값이 아님.
         '같은 가격·산 값 그대로 팔면' 은 판 값 = 산 값. 맞지 않으면 빼서 도구가 매도가별 경우로 계산하거나 되물음 */
      if (/^(transfer_tax|sell_settle)$/.test(name) && G0.moneys) {
        const SALE = /^\s*(?:원)?\s*(?:에|으로|로|정도에|쯤에|선에)?\s*(?:팔|매도|양도|처분|내놓|넘기)/, BUY = /^\s*(?:원)?\s*(?:에|으로|로|주고|정도에|쯤에)?\s*(?:샀|사서|산\s|매입|구입|취득|분양\s*받|낙찰)/;
        const SAME = /(같은\s*(?:가격|값|금액)|산\s*(?:값|가격)\s*(?:그대로|에|으로)|본전|그대로\s*팔)/;
        const role = { sale: [], buy: [], other: [], none: [] }, OTHER = /(대출|융자|빚|보증금|전세|월세|경비|수리비|중개|세금|취득세|이자)\s*(?:이|가|은|는|을|를|도)?\s*(?:약\s*)?$/; let same = false;
        uSents.map(fx).forEach(x => { if (SAME.test(x)) same = true; G0.moneys(x).forEach(m => { const after = x.slice(m.i + m.s.length, m.i + m.s.length + 10); const before = x.slice(Math.max(0, m.i - 8), m.i); if (SALE.test(after)) role.sale.push(+m.v); else if (BUY.test(after)) role.buy.push(+m.v); else if (OTHER.test(before)) role.other.push(+m.v); else role.none.push(+m.v); }); });
        if (args.acqp != null && role.buy.length && role.buy.indexOf(+args.acqp) < 0) args.acqp = role.buy[0];
        if (args.salep != null && !(role.sale.indexOf(+args.salep) >= 0 || (same && args.acqp != null && +args.salep === +args.acqp) || (role.none.indexOf(+args.salep) >= 0 && !(args.acqp != null && +args.salep === +args.acqp)))) delete args.salep;   // 역할을 알 수 없는 금액('팔 때 4억')은 그대로 — 산 값과 같으면 뺌(예전 규칙)
        if (args.salep == null && same && args.acqp != null) args.salep = +args.acqp; }
      /* 빌라·오피스텔·단독 '시세'(매매)는 market_lookup 이 아니라 region_lease·area_trades(7회차 LOCAL P0 s041 — '광주 서구 빌라 시세'에 market_lookup 을 세 번 불러 매매 시세를 못 내고 전월세만) */
      if (name === 'market_lookup' && /(빌라|다세대|연립|오피스텔|단독|다가구)/.test(t) && /(시세|얼마|가격)/.test(t) && !/(전세|월세|보증금|임대)/.test(t))
        return { ok: false, why: 'use_tool', value: { msg: "빌라·오피스텔·단독 매매 시세는 market_lookup 이 아니라 region_lease(kind villa·offi·house — 매매·전월세 대표값) 또는 area_trades(kind, region)로 부르세요" } };
      /* 양도차익·양도세·필요경비 정정은 계산 카드(calc_card)가 아니라 transfer_tax 로(5회차 LOCAL qb17-5 '필요경비를 1,600으로 정정, 차익 다시 계산' — calc_card nomatch 로 계산을 못 함) */
      if (name === 'calc_card' && T.TOOLS.transfer_tax && /(양도\s*차익|양도\s*세|양도\s*소득|필요\s*경비)/.test(String((args && args.q) || ''))) {
        return { ok: false, why: 'use_tool', value: { msg: `양도차익·양도세는 계산 카드가 아니라 transfer_tax 로 계산해요. 앞 계산과 같은 산 값·판 값·보유 기간·종류에 사용자가 바꾼 값만 고쳐 transfer_tax 를 다시 부르세요(차익 = 결과 gain 값 그대로)` } }; }
      /* 계산 카드로 취득세를 물을 때 사용자가 말한 종류가 주택이 아니면 acq_tax 로(5회차 qb06-5 — 상가 한 호실인데 calc_card 가 1주택 세율 카드를 붙임) */
      if (name === 'calc_card' && /취득세/.test(String((args && args.q) || '') + ' ' + t)) { const said = uSents.map(x => typesIn(x, t)).find(a0 => a0.length) || [], k0 = ({ comm: 'comm', bldg: 'building', land: 'land', factory: 'building', offi: 'offi' })[said[0]];
        if (k0) return { ok: false, why: 'kind_conflict', value: { said: TYPE_KO[said[0]] || said[0], got: '주택 취득세 계산 카드', msg: `사용자가 말한 부동산 종류는 '${TYPE_KO[said[0]] || said[0]}'예요 — 주택 취득세 카드(calc_card)는 쓰지 않았어요. acq_tax(kind='${k0}', price 사용자가 말한 값)로 다시 부르세요. 주택이 아니면 주택 수와 관계없이 acq_tax 결과의 세율이 그대로 적용된다는 점도 함께 말하세요(세율은 결과 값 그대로)` } }; }
      /* ④ 부동산 종류와 거래 종류는 따로(ChatGPT #612 07:36Z m02 — '수성구 빌라' 다음 '전세는?'에 아파트 전세 순위(nonres_rank kind=jeonse)로 11~14억):
         사용자가 가장 최근에 말한 부동산 종류(빌라·오피스텔·단독·상가·건물·토지·공장·아파트)와 도구가 볼 종류가 다르면 계산하지 않고 다시 고르게 */
      { const ptOf = TYPE_OF[name], pt = typeof ptOf === 'function' ? ptOf(args) : ptOf;
        /* 한 말(메시지) 안에서 종류를 여럿 말했으면 모두 허용(12/28 #934 — '아파트 매매와 오피스텔 비교해줘. 아파트 전세는 제외.'의 마지막 문장만 보고 오피스텔을 막던 것) */
        const by = uSents.by || [uSents], pos = x => uniq([].concat(...x.map(z => typesIn(z, t)))), said = pt ? by.map(pos).find(a0 => a0.length) || [] : [];
        if (pt) {
          /* 비교 허용은 가장 최근에 종류를 말한 문장 안에서만(12/26 운영 v2 경주 10턴 — 첫 말 '경주 아파트' 때문에 4턴 '황성동 땅 평당'에 아파트 거래 표가 통과하던 것) */
          if (said.length && said.indexOf(pt) < 0) {
            /* 이 말에 그 종류 이름이 있긴 한데 '빼는 말'로 읽힌 경우: 읽기가 틀릴 수 있어(부정의 부정 등) AI 에게 한 번 확인만 시키고, 그래도 같은 호출이면 그대로 부름 */
            const inMsg = (TYPE_W.find(([, k]) => k === pt) || [/$^/])[0].test(String((by.find(x => pos(x).length) || []).join(' ')) + ' ' + String(t || '')), ck = name + '|' + pt;
            if (inMsg && uSents.asked && uSents.asked.has(ck)) return null;
            if (inMsg && uSents.asked) uSents.asked.add(ck);
            const ko = TYPE_KO[said[0]] || said[0];
            return { ok: false, why: 'kind_conflict', value: { said: ko, got: TYPE_KO[pt] || pt, msg: `사용자가 말한 부동산 종류는 '${ko}'예요 — 이 도구 호출은 '${TYPE_KO[pt] || pt}' 자료라 쓰지 않았어요. 거래 종류(매매·전세·월세)는 그대로 두고 부동산 종류는 '${ko}'로 맞는 도구·kind 를 다시 골라 부르세요(예: ${TYPE_HINT[said[0]] || 'area_trades·region_lease 의 kind'})${inMsg ? `. 사용자가 '${TYPE_KO[pt] || pt}'도 함께 보자고 한 것이면 같은 호출을 그대로 한 번 더 부르세요` : ''}` }, again: inMsg ? 1 : undefined }; } } }
      /* ⑤ 단지 인자(danji·a·b·c·d — ChatGPT #612 07:36Z d14 '제주 외도일동 부영(2차)'이 서울 목동 code 11470 으로 계산): ⑴ 이 대화의 단지 찾기 결과(value·후보)에 있는 단지만
         ⑵ 그 단지의 시·군·구가 사용자가 말한 지역과 같아야 — 다르면 계산하지 않고 그 지역으로 다시 찾게(다른 단지로 몰래 바꾸지 않음) */
      { const sp = (T.TOOLS[name] || {}).args || {};
        for (const k of Object.keys(sp)) { if (sp[k].type !== 'danji' || !args[k] || typeof args[k] !== 'object') continue;
          const d = args[k], key = djKey(d); let seen = DJSEEN.get(key);
          if (!seen && !E.findDanji) seen = { code: String(d.code || ''), dong: d.dong || '', apt: d.apt || '' };   // 단지 찾기 자료가 없는 화면(시험 등) — 지역 대조만
          if (!seen && DJCHK[key]) seen = DJCHK[key];
          if (!seen) return { ok: false, why: 'danji_unfound', value: { arg: k, msg: `${k} 에 넣은 단지(${String(d.apt || '').slice(0, 30)}, 지역코드 ${String(d.code || '')})는 이 대화의 danji_find 결과에 없어요 — danji_find(name=사용자가 말한 단지 이름, region=사용자가 말한 지역)를 먼저 부르고 그 value 를 그대로 넣으세요. 후보가 여럿이면 사용자에게 어느 단지인지 물으세요` } };
          const ur = userRegion(uSents, G0, fx);
          if (ur && !codeIn(String(seen.code), ur, uSents)) { const gname = sggName(seen.code);
            return { ok: false, why: 'danji_region_conflict', value: { said: ur.said, got: `${gname} ${seen.dong || ''} ${seen.apt || ''}`.trim(), msg: `사용자가 말한 지역은 '${ur.said}'인데 이 단지는 ${gname || '다른 지역'} 단지예요 — 이 단지로 계산하지 말고 danji_find(region='${ur.said}')로 그 지역 단지를 다시 찾으세요. 그 지역에서 못 찾으면 못 찾았다고 밝히고 정확한 이름·동을 물으세요` } }; }
          args[k] = Object.assign({}, d, { code: seen.code, dong: seen.dong, apt: seen.apt }); } }
      /* ⑥ 장소 근처 질문(ChatGPT #612 08:35Z — 근처를 물었는데 지역 전체 순위 표): 근처(dongs·near·dong·station)로 좁히지 않은 순위·후보 도구는 부르지 않고 좁혀 부르게(빈 배열·빈 글자는 좁힌 것 아님) */
      if (/^(region_rank|nonres_rank|budget_search)$/.test(name) && NEAR_RX.test(String(t || '')) && !narrowed(args)) {
        return { ok: false, why: 'near_scope', value: { msg: '사용자는 특정 장소 근처를 물었어요 — 지역 전체 순위·후보로 답하지 마세요. 역·대학·종합병원이면 near(그 이름 — 실제 좌표 반경), 못 찾았거나 공원·관공서·학교 같은 장소면 그 장소가 있는 동과 바로 옆 동을 dongs 로 넣어 다시 부르세요(동 목록은 실제 거리를 잰 것이 아니라고 답에 밝혀요). 어느 동인지 모르면 사용자에게 물으세요' } }; }
      /* ② */
      /* 동까지 말한 시세 질문에 같은 구 다른 동을 부름(#976 — 청담동을 물었는데 압구정동): '근처'가 아니면 막음 */
      /* dong 칸으로 부른 것은 아래 argConflict 가 봄 — 여기는 동이 글(q·region) 속에 있는 호출만. '성성동 말고 두정동·옆 동네'처럼 뺀 동·이웃을 말한 질문은 AI 해석 그대로 */
      if (/^(market_lookup|price_trend|area_trades)$/.test(name) && !args.dong && !NEAR_RX.test(String(t || '')) && !/(말고|말구|아닌|아니고|아니라|빼고|제외|대신|옆\s*동네|이웃|옆\s*동)/.test(String(t || ''))) {
        const gx = x => { const e = G0.extract(String(x || ''), { sgg: E.sggList || [], sido: E.sidoList || [] }); return e && e.region ? `${e.region.sido || ''} ${e.region.name}`.trim() : ''; }, TD = placesOf(t, gx).filter(p => p.dong), ap = placeIn([args.region, args.dong].filter(Boolean).join(' ') || String(args.q || ''));
        if (TD.length && ap && ap.dong && !TD.some(p => p.region === ap.region && dongEq(p.dong, ap.dong))) return { ok: false, why: 'region_conflict', value: { said: TD.map(p => `${p.region} ${p.dong}`).join(' · '), got: `${ap.region} ${ap.dong}`, msg: `사용자가 말한 곳은 '${TD.map(p => p.dong).join('·')}'이에요 — 그 동으로 다시 부르세요. 다른 동 값을 이 동 값처럼 말하지 마세요` } }; }
      const rgA = typeof args.region === 'string' ? args.region : name === 'market_lookup' && typeof args.q === 'string' ? args.q : '';   // 지역을 질문 글(q)로 받는 시세 조회도 같은 대조(#976 — 청담동을 물었는데 q 에 노원구가 와도 답하던 것)
      if (T.TOOLS[name] && T.TOOLS[name].args && (T.TOOLS[name].args.region || name === 'market_lookup') && rgA && E.sggList) {
        const cx = { sgg: E.sggList || [], sido: E.sidoList || [] }, flat = x => String(x || '').replace(/\s+/g, '');
        const us = uSents.map(x => { const e = G0.extract(fx(x), cx) || {}; if (!e.region && !e.cityChoice) { const p = placeIn(x), z = p && G0.extract(p.region, cx); if (z && z.region) return { x: x + ' ' + p.region, e: z }; } return { x, e }; }).find(o => o.e && (o.e.region || o.e.sido || (o.e.cityChoice && !o.e.cityChoice.amb)));
        const ae = G0.extract(rgA + (args.dong ? ' ' + args.dong : ''), cx);
        if (us && ae && (ae.region || ae.sido)) {
          const U = us.e, inSent0 = stem => stem && flat(us.x).indexOf(stem) >= 0, aName = ae.region ? String(ae.region.name || '') : '', aStem = flat(aName).replace(/(특별자치시|특별시|광역시|시|군|구)$/, '');
          /* AI 지역 이름이 사용자 문장에 그대로 있으면(비교 질문 '강남 vs 서초') 충돌 아님 — 단 같은 이름이 여러 곳이면(광주·남구) 시·도까지 맞아야 */
          const ambA = (() => { const e2 = G0.extract(aStem, cx); return !!(e2 && e2.cityChoice && e2.cityChoice.amb); })(), sdA = String((ae.region && ae.region.sido) || '').slice(0, 2);
          const inSent = stem => ambA ? inSent0(sdA + stem) || inSent0(sdA + '도' + stem) : inSent0(stem);
          const uCodes = U.region ? [String(U.region.code)] : (U.cityChoice && Array.isArray(U.cityChoice.districts) ? U.cityChoice.districts.map(d => String(d.code)) : []);
          const uSido = U.region ? U.region.sido : U.sido, aSido = ae.region ? ae.region.sido : ae.sido;
          let bad = false;
          if (ae.region && uCodes.length && uCodes.indexOf(String(ae.region.code)) < 0 && !(U.region && String(ae.region.code).slice(0, 4) === String(U.region.code).slice(0, 4) && /구$/.test(String(U.region.name || '')) === false)) bad = !inSent(aStem);
          else if (ae.region && !uCodes.length && uSido && aSido && uSido !== aSido) bad = !inSent(aStem);
          else if (!ae.region && U.region && aSido && U.region.sido === aSido) bad = true;   // 좁힌 구를 두고 시·도 전체로 넓힘(r3 '유성구로 좁혀 줘' 뒤 대전 전체)
          /* 한 질문에 두 곳을 적은 비교('청담동, 상계동')는 쉼표·'그리고'로 문장이 나뉘어 뒤의 곳만 '가장 최근 지역'이 되던 것 — 이번 질문에 적힌 곳이면 맞음(뺀 곳은 아님) */
          if (bad && ae.region && !/(말고|말구|빼고|제외|대신|아니고|아닌)/.test(String(t || ''))) { const TP2 = placesOf(t, x => { const e = G0.extract(String(x || ''), cx); return e && e.region ? `${e.region.sido || ''} ${e.region.name}`.trim() : ''; }); if (TP2.length > 1 && TP2.some(p => { const e = G0.extract(p.region, cx); return e && e.region && String(e.region.code) === String(ae.region.code); })) bad = false; }
          if (bad) { const said = U.region ? `${U.region.sido || ''} ${U.region.name || ''}`.trim() : String(U.sido || (U.cityChoice && U.cityChoice.name) || '');
            return { ok: false, why: 'region_conflict', value: { said, got: rgA, msg: `사용자가 가장 최근에 말한 지역은 '${said}'예요 — 그 지역(그 안의 구·동은 괜찮아요)으로 ${name === 'market_lookup' ? 'q' : 'region'} 을 다시 넣어 불러 주세요. 다른 곳을 뜻하는지 애매하면 사용자에게 물어보세요` } }; } } }
      return null;
    }
    /* 순위 도구의 가격 범위는 사용자가 말한 금액만(6회차 qb09-3 '대지 3.3㎡당도 따로' — 앞 조건은 12억 이하인데 AI 가 price_min 3억·price_max 5억을 지어 넣음):
       price_min·price_max 가 이 대화 사용자 말의 금액('N억대'면 그 1억 범위 안)이 아니면 뺌 */
    function priceArgsFix(name, args, uSents) {
      if (!/^(nonres_rank|region_rank)$/.test(name) || !args) return; const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); if (!G0 || !G0.moneys) return;
      const said = [], dae = []; (uSents || []).forEach(x => { const fx = G0.spokenFix ? G0.spokenFix(String(x)).text : String(x); G0.moneys(fx).forEach(m => { said.push(+m.v); if (/^\s*대/.test(fx.slice(m.i + m.s.length, m.i + m.s.length + 2))) dae.push(+m.v); }); });
      const ok = v => said.some(s0 => Math.abs(s0 - v) < 1) || dae.some(d => v >= d && v < d + (d >= 10000 ? 10000 : 1000));
      ['price_min', 'price_max'].forEach(k => { if (args[k] != null && +args[k] > 0 && !ok(+args[k])) delete args[k]; }); }
    function argFix(name, args, spec, uSents) {
      /* 사용자 금액의 10·100배로 넣은 값(6회차 l001-1 '통건물 25억' → price 2,500,000(250억)): 사용자 말에 그 1/10·1/100 금액만 있으면 그 값으로 */
      { const G1 = root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
        if (G1 && G1.moneys) { const said = []; (uSents || []).forEach(x => (G1.moneys(G1.spokenFix ? G1.spokenFix(String(x)).text : String(x)) || []).forEach(m => said.push(+m.v)));
          ['price', 'salep', 'acqp', 'max', 'min'].forEach(k => { const v = +args[k]; if (!(v > 0) || !spec[k] || said.some(s0 => Math.abs(s0 - v) < 1)) return;
            const f = [10, 100].find(d => said.some(s0 => Math.abs(s0 * d - v) < 1)); if (f) args[k] = v / f; }); } }
      Object.keys(args).forEach(k => { const sp = spec[k]; if (!sp || typeof args[k] !== 'number') return; if (!(sp.type === 'money' || (sp.type === 'int' && MAN_KEYS[k]))) return;
        const v = args[k]; if (v >= 1e7 && v % 1e4 === 0) args[k] = v / 1e4; });
      if (spec.exp) { const G0 = root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
        const sn = (uSents || []).find(x => /(필요\s*경비|경비)/.test(x) && /\d|[일이삼사오육칠팔구십백천]\s*(억|천|만)/.test(x));
        if (sn && G0 && G0.moneys) { const fx = G0.spokenFix ? G0.spokenFix(sn).text : sn, i = fx.search(/(필요\s*경비|경비)/), ms = G0.moneys(fx).filter(m => m.i >= i - 20);
          /* 경비 바로 뒤 값을 먼저(5회차 qb17-4 '취득 1억 5천·양도 2억 4천·필요경비 800' — 단위 없는 800 을 못 읽고 가장 가까운 '양도 2억 4천'을 필요경비로 넣어 양도세 0원):
             ① 경비 뒤 12자 안의 금액 ② 경비 뒤 단위 없는 숫자(만 원으로 읽음 — AI 값과 같으면 그대로) ③ 앞쪽 금액은 '취득·양도·판·산·매매' 낱말이 바로 앞에 붙지 않은 것만 */
          const j = fx.slice(i).search(/경비/) + i + 2, after = ms.filter(m => m.i >= j && m.i - j <= 12).sort((a, b) => a.i - b.i)[0];
          const bare = /^\s*(?:는|은|가|이|로|으로)?\s*(?:약\s*)?(\d{1,3}(?:,\d{3})*|\d+)(?!\s*(?:억|천|만|원|%|년|개월|㎡|평))/.exec(fx.slice(j));
          const ROLE = /(취득|양도|판\s*값|산\s*값|매매|매도|매입|분양)\s*(?:가|가격|가액|금액)?\s*(?:은|는|이|가)?\s*$/;
          const before = ms.filter(m => m.i < i && !ROLE.test(fx.slice(Math.max(0, m.i - 8), m.i))).sort((a, b) => b.i - a.i)[0];
          let v = after ? after.v : bare ? +bare[1].replace(/,/g, '') : before ? before.v : 0;
          if (!after && bare && +args.exp > 0 && +args.exp === v) v = +args.exp;
          if (v > 0 && v < 1e7) { args.exp = v; delete args.exp_unknown; } } } }
    async function handle(text, hst, info) {
      info = info || {};
      /* 말로 한 금액 바로잡기(대표 12/26 공통 규칙 6 — '이옥'·'오 억'·'이 억 오천' → 2억·5억·2억 5천, s001 '강남구 빌라 전용 50㎡ 이옥에 나왔는데'를 이름으로 읽던 것): guide-core spokenFix 하나로(화면 입력칸·v1 과 같은 함수) — 질문을 바꾸지 않고 금액 글자만 */
      { const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); if (G0 && G0.spokenFix) text = G0.spokenFix(String(text || '')).text; }
      const t = mask(String(text || '').trim()); if (!t) return null;
      /* 법정동 사전을 미리(도구들이 동 이름 '둔산동'을 시·군·구로 — 화면 캐시라 두 번째부터는 바로) */
      if (E.bjd && !root.JDJ_BJD) { try { const B = await E.bjd(); if (B) root.JDJ_BJD = B; } catch (e) { /* 없으면 구 이름만 */ } }
      { const hq = hereAsk(t, info, text, hst); if (hq) return hq; }
      const turns = (info.turns || []).filter(x => x && x.t).map(x => ({ r: x.r === 'u' ? 'u' : 'b', t: mask(String(x.t)), f: x.f, k: x.k }));
      /* 조각 입력('가평에.') 되묻기 규칙(FRAG)은 v2 정상 경로에서 쓰지 않음 — 대표 12/26 '질문 가로채기 완전히 제거': 짧은 말도 AI 가 앞 대화와 함께 이해하고 필요하면 AI 가 되물음(FRAG 는 AI 장애 때 v1 에서만) */
      /* 대화 상태(ChatGPT 12/24 18:33 반례 — '좌동 4억 아파트' 뒤 '전세 끼고 사면 얼마 필요해?'가 빌라로 바뀜): 최근 비서 답 2개는 길게(f:1)
         + 직전 답의 집예보 자료(도구·조건·후보 — 유형·지역·예산)를 AI 에 그대로 넘겨 AI 가 이어 판단(규칙으로 고치지 않음) */
      /* 새 대화(앞 비서 답 없음)면 이 화면이 들고 있던 지난 대화 상태를 비움(engine #367 12/27 MX004 — 같은 화면의 앞 대화 '제주 아파트 매매' 후보가
         새 대화 '제주 오피스텔 전세'의 '이 대화의 후보'로 넘어가 전세가율·주차를 다른 단지로 답하던 것). 카드 줄(k:'card')만 있는 첫 질문도 새 대화 */
      if (!turns.some(x => x.r === 'b' && x.k !== 'card')) { CANDS.clear(); LASTC = []; LASTRANK = []; last = null; talkRegion = ''; PREV = []; HIST = []; LASTK = []; HPT = []; HRES = []; LASTP = null; REFS = []; DJSEEN.clear(); Object.keys(DJCHK).forEach(k => { delete DJCHK[k]; }); }
      { let k = 2; for (let i = turns.length - 1; i >= 0 && k > 0; i--) if (turns[i].r === 'b') { turns[i].f = 1; k--; } }
      const lastBot = turns.filter(x => x.r === 'b').pop();
      /* 직전 답 확인은 꾸밈(**)·줄바꿈을 지운 글끼리(5차 뒤 운영 J1·J6 — 답에 **굵게**가 있으면 화면 대화 줄(굵게 지움)과 맞지 않아 ctx 가 통째로 빠지고 '후보 전세를 지금 확인할 수 없어요'로 답하던 것) */
      const ctx = last && lastBot && keyOf(lastBot.t).indexOf(last.key) >= 0 ? last.ctx : '';
      const tyH = (() => { const G = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); return G && G.typoHint ? G.typoHint(t) : ''; })();   // 오타 후보('아파트 세전' → 전세?)는 글을 바꾸지 않고 AI 에게 알림만
      const ACON = root.JDJ_ACON || (typeof require === 'function' ? (() => { try { return require('./asst-contract.js'); } catch (e) { return null; } })() : null), LEAN0 = !!ACON && leanOn(), LEAN = LEAN0;
      /* 글자 → 곳(법정동·시·군·구 사전만 — 표현 규칙 아님) */
      const placeCodes = x => { const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); const rf = regionFix(x); let e = null; try { e = G0 && G0.extract ? G0.extract(rf ? rf.region : String(x || ''), { sgg: E.sggList || [], sido: E.sidoList || [] }) : null; } catch (er) { e = null; } if (!e) return null;
        const MKA = BJDX() && (root.JDJ_AMKT || (typeof require === 'function' ? (() => { try { return require('./asst-market.js'); } catch (er) { return null; } })() : null)), RA = !rf && MKA && MKA.regionFind ? MKA.regionFind(String(x || ''), BJDX()) : null, AM = RA && !(RA.codes || []).length && Array.isArray(RA.amb) && RA.amb.length > 1 && !(e.region && String(x).replace(/\s+/g, '').indexOf(String(e.region.name).split(' ').pop()) >= 0) ? RA.amb : null;   // 같은 이름 동이 여러 시·군·구에(고덕동·송도동) — 널리 알려진 한 곳으로 정하지 않음
        if (AM && (e.region || !e.cityChoice)) return { codes: AM.map(z => String(z.g)), dong: AM[0].dong, name: AM[0].dong, amb: AM.map(z => z.name) };
        if (e.region) return { codes: [String(e.region.code)], sido: e.region.sido, dong: rf ? rf.dong : '', gu: rf ? rf.region : '', name: rf ? `${rf.region} ${rf.dong}` : `${e.region.sido || ''} ${e.region.name}`.trim() };
        if (e.cityChoice) return { codes: (e.cityChoice.districts || []).map(d => String(d.code)), sido: e.cityChoice.sido || e.sido, name: String(e.cityChoice.name || x), amb: e.cityChoice.amb && !e.cityChoice.gj ? e.cityChoice.lab || (e.cityChoice.districts || []).map(d => `${d.short} ${d.name}`) : null }; if (e.sido) return { codes: [], sido: e.sido, name: String(e.sido) };
        return null; };
      /* 비서가 되물었는지(값 없이 묻기만 한 답) · 그 되물음이 지금 있는 곳을 물은 것인지 — 비서가 쓴 글만 봄 */
      const askedPlace = b => !!b && /(\?|알려\s*주|말씀해\s*주)/.test(b) && !/\d\s*(억|만)\s*원/.test(b), askedHere = b => askedPlace(b) && /(지금|현재|계신|계세|근처|주변|위치)/.test(b);
      const pendOf = () => { const F = new Map(); turns.forEach((x, i) => { if (x.r === 'u' && i && turns[i - 1].r === 'b') F.set(x.t, askedPlace(String(turns[i - 1].t))); }); return uAll.map(x => !!F.get(x)); };
      let PWORD = null; const LIFEW = new Set();
      let GU1 = null; const oneGu = () => { if (!GU1) { const M = new Map(); (E.sggList || []).forEach(g => { const n = String(g.name || '').split(' ').pop(); if (n.length >= 3) M.set(n, M.has(n) ? null : g); }); GU1 = [...M].filter(z => z[1]); } return GU1; };
      const placesIn = x => { const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null), gx = y => { let e = null; try { e = G0 && G0.extract ? G0.extract(String(y || ''), { sgg: E.sggList || [], sido: E.sidoList || [] }) : null; } catch (er) { e = null; } return e && e.region ? `${e.region.sido || ''} ${e.region.name}`.trim() : ''; };
        const fx = String(x || '').replace(/\s+/g, ''), w = placeCodes(x), L = placesOf(String(x || ''), gx).filter(p => (p.dong && fx.indexOf(p.dong) >= 0) || fx.replace(/[가-힣]{2,8}(?:특별시|광역시|특별자치시|특별자치도)/g, '|').indexOf(String(p.region).split(' ').pop()) >= 0).map(p => placeCodes([p.region, p.dong].filter(Boolean).join(' '))).filter(Boolean); if (w && !w.amb && w.dong && L.length && !L.some(z => z.dong)) return [w];
        /* '종로구랑 영도구'처럼 시·군·구를 둘 넘게 말하면 모두(하나만 읽어 나머지 곳의 조회를 막던 것): 전국에서 하나뿐인 이름이 글에 그대로 있는 것만 더함 */
        const add = z => { if (z && !z.amb && (z.codes || []).length === 1 && !L.some(y => (y.codes || []).indexOf(z.codes[0]) >= 0)) L.push(z); }; if (L.length || w) { add(w); const s0 = ` ${String(x || '')} `; oneGu().forEach(([n, g]) => { if (s0.indexOf(n) > 0 && !/[가-힣]/.test(s0[s0.indexOf(n) - 1])) add({ codes: [String(g.code)], sido: g.sido, dong: '', gu: '', name: `${g.sido} ${g.name}` }); }); }
        return L.length ? L : w ? [w] : []; };
      /* 사용자가 알려 준 지금 있는 곳(가장 최근): 비서가 있는 곳을 물은 바로 다음 말, 또는 '여기 ○○동이야' — '지금 강남구에 있는 아파트'처럼 물건이 있는 곳은 아님 */
      const hereTold = () => { const L = turns.concat([{ r: 'u', t }]); for (let i = L.length - 1; i >= 0; i--) { if (L[i].r !== 'u') continue; const b = i && L[i - 1].r === 'b' ? String(L[i - 1].t) : '', x = String(L[i].t || '').trim();
        const P = askedHere(b) || /^(?:나\s*|저\s*|난\s*|전\s*)?(?:지금\s*|현재\s*)?(?:여기(?:는|가)?|지금|현재\s*위치(?:는|가)?)\s*[가-힣0-9\s]{1,18}(?:동|읍|면|구|시|군|역)(?:\s*(?:이야|야|이에요|예요|입니다|인데|이요|요)|에\s*(?:있어|있습니다|있는데|와\s*있|도착))/.test(x) ? placeCodes(x) : null; if (P && !P.amb && (P.codes || []).length) return x; } return ''; };
      /* 새 구조의 대화 기억(프로그램이 실제로 조회한 것만 — 사용자 글을 읽어 짐작한 조건 줄 condOf 대신): 지금까지 본 자료 한 줄씩 */
      const MONEYAT = x => { const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); try { if (!G0 || !G0.moneys) return []; const s0 = String(x || ''), L = G0.moneys(s0).filter(m => +m.v > 0); return L.length || !G0.spokenFix ? L : G0.moneys(G0.spokenFix(s0).text).filter(m => +m.v > 0).map(m => ({ v: m.v, i: 0, s: s0 })); } catch (e) { return []; } }, MONEY = x => MONEYAT(x).map(m => +m.v);
      const factsOfRes = x => { try { return ACON ? ACON.factsOf(x.tool, x.r, MONEY) : []; } catch (e) { return []; } };
      const histOf = x => { const r = x.r, a = x.args || {}, v = (r && r.value) || {}, one = y => String(y == null ? '' : y).split('\n')[0].replace(/\*\*/g, '').trim(), st = (r.tradeTables || []).find(g => g && Array.isArray(g.months) && Array.isArray(g.rows) && g.rows[0]), dj = a.danji && a.danji.apt ? a.danji.apt : '';
        if (x.tool === 'loan_payment') return { label: `대출 ${won0(v.principal)}·${v.years}년·연 ${v.rate_pct}%`, say: one(v.month_say) };
        if (st) { const H = st.head || [], R = st.rows[0]; return { label: String(st.cap || '').replace(/\s*기간별.*$/, ''), say: [one(R[0]), one(R[1])].concat(R.slice(2, 4).map((c, i) => (one(c) && one(c) !== '-' ? `${one(H[i + 2]).replace(/\([^)]*\)|\s*중간값.*$/g, '')} ${/월세/.test(String(H[i + 2])) ? String(c).split('\n').slice(0, 2).join(' ') : one(c)}` : ''))).filter(Boolean).join(' ') }; }
        if (v.calcView && v.calcView.result) return { label: [v.calcView.title, ((v.calcView.inputs || [])[0] || {}).value].filter(Boolean).join(' '), say: one(v.calcView.result.value) };
        return { label: [a.region, a.dong, dj, a.kind && TYPE_KO[K2T[a.kind]] ? TYPE_KO[K2T[a.kind]] : ''].filter(z => typeof z === 'string' && z).join(' ') || x.tool, say: one(v.head || (r.basis || [])[0] || '') }; };
      const histPut = L => { L.filter(x => x && !x.auto && x.r && x.r.ok && !x.r.dup).forEach(x => { const h = histOf(x); if (!h.say) return; const k = h.label + h.say.slice(0, 7); HIST = HIST.filter(z => z.k !== k).concat([{ k, label: SAFE0(h.label), say: SAFE0(h.say), facts: factsOfRes(x), home: x.home || (used.slice().reverse().find(u => u.home && u.tool === x.tool && u.r && u.r.ok && (u.r === x.r || JSON.stringify(u.args) === JSON.stringify(x.args) || used.filter(z => z.tool === x.tool && z.r && z.r.ok).length === 1)) || {}).home || null }]).slice(-16); });
        const ks = L.filter(x => x && !x.auto && x.r && x.r.ok).flatMap(x => (/^(recent_trades|danji_compare|danji_find|danji_facility)$/.test(x.tool) ? ['apt'] : ACON.DATA.test(x.tool) ? ACON.kindOfTool(x.tool, x.args || {}, q => typesIn(q, '').map(z => ({ comm: 'shop', bldg: 'building' })[z] || z)) : [])); if (ks.length) LASTK = [...new Set(ks)]; };
      const srcOfNum = (v, is) => { const rf = (!is || is === 'price') && REFS.slice().reverse().find(z => !z.unit && Math.abs(z.v - +v) <= 1); if (rf) return rf.what; const hit = F => F.some(f => f.v === Math.round(+v) && (!is || f.is === is)), h = HIST.slice().reverse().find(z => hit(z.facts)); if (h) return h.label; const u = used.find(z => z.r && z.r.ok && hit(factsOfRes(z))); if (u) return histOf(u).label; for (const [n0, c0] of CANDS) if (c0 && ((c0.price === +v && (!is || is === 'price')) || (c0.jeonse_med === +v && (!is || is === 'dep')))) return n0; return ''; };
      /* 빌릴 금액을 말하지 않았을 때 기준이 되는 앞 계산: 가장 최근의 한도(상한) 또는 앞에서 계산한 대출 금액 */
      const capOf = () => { const L = HIST.map(h => ({ label: h.label, say: h.say, facts: h.facts, home: h.home })).concat(used.filter(x => x && x.r && x.r.ok && !x.r.dup).map(x => Object.assign(histOf(x), { facts: factsOfRes(x), home: x.home }))); for (let i = L.length - 1; i >= 0; i--) { const h = L[i], prev = /^대출 \d/.test(String(h.label)) /* '대출 한도 계산 3억 원'(주택 한도)을 앞 대출로 읽어 그 한도를 못 쓰던 것 */, v = MONEY(prev ? h.label : h.say)[0]; if (v > 0 && (h.facts || []).some(f => f.is === 'nloan' && f.v === Math.round(v))) return { v, prev, label: h.label, price: ((h.facts || []).find(f => f.is === 'price') || {}).v || 0, home: h.home || null }; } return null; };
      const histText = () => { const B = HIST.slice().reverse(), U2 = B.filter((h, i) => B.findIndex(z => z.label === h.label) === i).reverse(), L = U2.map((h, i) => `${i + 1}. ${h.label}: ${h.say}`.slice(0, 110)); while (L.length > 1 && L.join('\n').length > 900) L.shift();
        return (L.length ? `<이 대화에서 본 자료 — 차례대로> ${L.join(' / ')} (사용자가 지금까지 본 곳 전체를 견주거나 정리해 달라고 하면 마지막 것만 다시 조회하지 말고 이 목록 모두를 이 값 그대로 적기. 종류·거래·면적이 다르면 종류마다 나눠서)` : ''); };
      const placeSame = (p, q) => { const f = x => String(x || '').replace(/\s+/g, ''); if (f(p) === f(q)) return true; const A = placeCodes(p), B = placeCodes(q); /* 도구에 '광주시'처럼 여러 곳에 걸리는 이름만 적었어도, 사용자가 이번 말에 그 가운데 한 곳을 분명히 말했고 그곳을 받았으면 같은 곳 */ { const one = (x, y, xs) => !!(x && y && (y.codes || []).length === 1 && (x.amb || (x.codes || []).length > 1) && !y.dong && f(xs).indexOf(f(String(y.name || '').split(/\s+/).pop())) >= 0 && placesIn(t).some(z => z && !z.amb && (z.codes || []).join() === y.codes.join())); if (one(A, B, p) || one(B, A, q)) return true; } return !!(A && B && String(A.dong || '') === String(B.dong || '') && (A.codes || []).slice().sort().join() === (B.codes || []).slice().sort().join() && (A.codes || []).length); };   // 좁은 곳의 실패가 넓은 곳의 성공으로 풀리지 않게 정확히 같은 곳만
      const pendingLook = L => (ACON ? ACON.unresolved(L, { same: placeSame, codeName: sggName, kinds: x => typesIn(x, ''), area: AREQ }) : []);
      /* 두 곳 비교 대조(asst-tables cmpBad): 이번 조회와 앞 대화의 조회를 지역·조건·값으로 */
      const condX = x => { try { return ACON.condOfCall(x.tool, x.args || {}, { codeName: sggName, kinds: z => typesIn(z, ''), area: AREQ }).c; } catch (e) { return {}; } }, PTS = () => { const TB = ATB(); return LEAN && TB && TB.points ? HPT.concat(TB.points(used.map(x => Object.assign({ cur: 1 }, x)), condX)) : []; }, DJUSED = () => used.some(x => x && x.r && x.r.ok && /^(danji_compare|recent_trades|danji_find|danji_facility)$/.test(x.tool)), YP = () => used.flatMap(x => { const L = (x && x.r && x.r.ok && x.r.value && x.r.value.yoy_pairs) || []; if (!L.length) return []; const p = ATB().pointOf(x, condX); const R = p ? String((p.at || {}).region || '').trim() : '', rs = R.split(/\s+/), sd = (rs[0] || '').replace(/(특별자치시|특별자치도|특별시|광역시|자치도|도)$/, ''), SD = ({ 경상북: '경북', 경상남: '경남', 전라북: '전북', 전라남: '전남', 충청북: '충북', 충청남: '충남' })[sd] || sd, tl = [rs.slice(1).join(' '), (p && p.at && p.at.dong && String(p.at.dong).indexOf(',') < 0) ? p.at.dong : ''].filter(Boolean).join(' ');   /* 이름이 같은 구(부산 중구·대구 중구)를 시·도까지 붙여 가림 */
        return L.map(y => Object.assign({ names: p ? p.names.concat(tl ? [SD + ' ' + tl, (rs[0] || '') + ' ' + tl, tl] : []) : [], place: p ? (tl ? SD + ' ' + tl : p.place) : '', src: p ? R + '|' + p.place + p.key : '' }, y)); }), NONE = () => used.map(x => x && x.r && x.r.value && x.r.value.none).filter(Boolean),
        factBad = x => { const TB = ATB(); if (!LEAN || !TB || !TB.cmpBad) return []; try { return TB.trendBad(x, YP()).concat(DJUSED() ? [] : TB.cmpBad(x, PTS()), TB.noneBad(x, NONE()), TB.labelBad(x, used, HRES), TB.unaskedNone(x, used), TB.scopeBad(x, used, HRES, { many: ACON.seenAll(t, placesIn(t).length > 0) || /(비교|견주|차이|보다|둘\s*중|어디가|랑\s|이랑|대비)/.test(String(t || '')) })); } catch (e) { return []; } };
      const used = [];   // 시도마다 비움(재시도 때 앞 시도의 도구 결과가 섞이지 않게)
      /* 가정(assume)은 사용자가 '대충·대략'을 원했을 때만(대표 원칙 · 12/24 상계동: 소득을 말하지 않았는데 'AI 가 연소득 6,500만 원 가정' 대출 한도·집값 상한이 붙어
         본문의 '현금만으로 상한'과 숫자가 섞이던 것) — 아니면 assume 을 빼고 계약대로 되묻기 */
      const userAll = [t].concat(turns.filter(x => x.r === 'u').slice(-4).map(x => x.t)).join(' ');
      /* 사용자 문장 목록(최신이 앞) — 가장 최근 뜻을 따름(독립 검토 12/24 23:33: '아까는 대충, 지금은 정확하게'에서 대충으로 보던 것) */
      const uAll = Array.isArray(info.users) && info.users.length ? info.users.map(x => mask(String(x || ''))).filter(x => x && x !== t) : turns.filter(x => x.r === 'u').map(x => x.t);   // 대화 전체 사용자 말(5차 판정 MX-L1#20: 20턴 대화에서 앞서 말한 무주택 7년·부양가족 2명을 다시 묻던 것 — 최근 4개만 보던 것)
      /* 천 단위 쉼표(1,200만)는 문장을 나누지 않음(qb17 반례 — '필요경비 1' · '200만 원'으로 쪼개져 필요경비 1만 원) */
      const uSents = [t].concat(uAll.slice(-40).reverse()).map(String).reduce((A, m) => A.concat(m.split(/(?<=[.?!。\n])(?!\d)\s*|(?:(?<!\d),|,(?!\d)|그리고|근데|지금은|이번엔|이번에는)\s*/).filter(Boolean).reverse()), []);
      uSents.by = [t].concat(uAll.slice(-40).reverse()).map(m => String(m).split(/(?<=[.?!。\n])(?!\d)\s*|(?:(?<!\d),|,(?!\d)|그리고|근데|지금은|이번엔|이번에는)\s*/).filter(Boolean).reverse()); uSents.asked = new Set();   // 말(메시지)별 문장 · 이번 턴에 한 번 확인시킨 종류
      const cond = uAll.length ? (() => { try { return condOf(t, uAll); } catch (e) { return ''; } })() : '';   // 이어 묻기 조건 한 줄(첫 질문에는 없음)
      const AREQ = root.JDJ_AREQ || (typeof require === 'function' ? (() => { try { return require('./asst-req.js'); } catch (e) { return null; } })() : null);   // 면적 조건 계약·자료 종류 표시(#934)
      const rough = (() => { for (const sn of uSents) { const r = ROUGH.test(sn), x = EXACT.test(sn); if (r || x) return r && !x; } return false; })();
      /* 같은 단지 조회 도구를 한 턴에 너무 많이(6차 M3-10-apt#2: 후보 10곳 recent_trades 를 한꺼번에 → 세 번째 왕복 요청이 커져 서버 실패 → 예전 경로로 대체) — 한 턴에 5번까지, 그 뒤는 직전 자료 값을 쓰라고 돌려줌 */
      const CAP = { recent_trades: 5, danji_find: 6, acq_tax: 6, closing_costs: 6 }, used0 = {};
      const CX = nm => ({ run: (tool, a0) => T.run({ id: 'v2c', tool, args: a0 }, EV), uSents, today: E.today, name: nm });   // 도구 cases 에 넘기는 것(같은 도구 실행·사용자 문장·오늘)
      /* 가격 판단 질문이면 매물 가격 확인(price_check)을 화면이 보장(8회차 l133 LOCAL — 같은 '빌라 2억 5천에 나왔는데 적당해?'가 building_price·nonres_rank 경로로 가면 지역 대표값 없이 '단정하기 어려워요'):
         AI 가 다른 도구를 먼저 부르고 이번 턴에 price_check 가 없으면 사용자 말(종류·지역·면적·금액)로 한 번 불러 그 결과를 함께 줌 — 숫자는 도구 값(같은 지역·종류 실거래 비교) */
      const PJQ = /(나왔는데|나온|매물|호가|부르는데|에\s*샀|사려는데)[^.?!\n]{0,20}(적당|괜찮|싼|비싼|비싸|저렴|높|낮|시세보다|어때|맞아)|(적당한\s*가격|싼\s*거|비싼\s*거|비싼\s*편|싼\s*편)/;
      const pjArgs = () => { const G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); if (!G0 || !G0.moneys) return null;
        const fx = G0.spokenFix ? G0.spokenFix(String(t)).text : String(t), m = G0.moneys(fx).find(x => +x.v > 0); if (!m) return null;
        const kd = (typesIn(fx, '') || [])[0], KM = { apt: ['apt'], villa: ['villa'], offi: ['offi'], shop: ['comm'], building: ['comm', 'bldg'], land: ['land'] }, km = KM[kd]; if (!km) return null;
        const ur = userRegion([t], G0, x => (G0.spokenFix ? G0.spokenFix(String(x || '')).text : String(x || ''))); const rw = (/(?:^|\s)([가-힣]{1,6}(?:시|군|구))(?=\s)/.exec(fx) || [])[1], rg = rw && (!ur || !ur.said || ur.codes.length === 0) ? rw : ur && ur.said; if (!rg) return null;   // 시·군·구 낱말을 그대로(도구가 지역을 풀어 씀)
        const ma = /(\d+(?:\.\d+)?)\s*(㎡|m2|제곱)/.exec(fx), mp = /(\d+(?:\.\d+)?)\s*평(?!형|당)/.exec(fx), area = ma ? +ma[1] : mp ? Math.round(+mp[1] * 3.3058 * 10) / 10 : 0;
        return Object.assign({ kind: km[0], region: rg, price: +m.v }, km[1] ? { ctype: km[1] } : {}, area > 0 ? { area } : {}); };
      let simNow = ''; let NEXTP = null; EV.lean = LEAN0 ? 1 : 0; EV.said = x => [t].concat(uAll).some(u => String(u).replace(/\s+/g, '').indexOf(x) >= 0);
      /** 자료 조회 결과에 '무엇이라고 말해야 하는지'(0건 확인·이름 못 찾음·자료 없음·조회 실패·아직 조회 안 함)를 붙임 */
      const withLook = (name, r) => { if (!LEAN0 || !r || !ACON.DATA.test(name)) return r; const k = ACON.lookup(r); if (r.ok && k === 'fail') r = Object.assign({}, r, { ok: false, why: 'fail' }); /* 판정은 lookup 하나 — 다 읽지 못한 0건을 뒤의 코드가 성공으로 다루지 않게 */ const L = ACON.LOOK[k]; return L ? Object.assign({}, r, { value: Object.assign({ lookup: `${L[0]} — ${L[1]}${k === 'name' || k === 'nodata' ? '. 같은 지역·종류의 area_trades 로 이어서 확인하세요' : ''}` }, r.value && typeof r.value === 'object' && !Array.isArray(r.value) ? r.value : {}) }) : r; };
      const run1 = async (name, args0) => {
        if (!T || !T.TOOLS || !T.TOOLS[name]) return { ok: false, why: 'unknown' };
        /* 새 구조(조건 계약 — asst-contract.js, 켰을 때만): 문장을 읽어 AI 의 조건을 고치지 않고, AI 가 밝힌 조건 출처를 사실로 대조. 아래에서 LEAN 이면 건너뛰는 묶음이 '표현마다 더한 규칙' */
        /* 새 구조는 '지역 자료를 찾는 도구'에만. 청약·세금·대출처럼 개인 조건으로 계산하는 도구는 같은 수준의 근거 계약이 생길 때까지 기존 확인(말한 적 없는 값 빼기·말한 숫자 대조)을 그대로(#982 지적) */
        const LEAN = LEAN0 && !ACON.PERSONAL.test(name);
        /* '비슷한 가격의 다른 곳': 앞에서 보여 준 같은 종류의 값 하나를 기준으로 위아래 20% 거래를 바로 찾음. 한 건도 없으면 50%까지 한 번 넓히고 그렇게 밝힘. 사용자가 금액을 직접 말했으면 그 금액으로 */
        if (LEAN0 && !simNow && /^(area_trades|nonres_rank)$/.test(name) && args0 && args0.region && ACON.similar(t) && !MONEY(t).length) {
          const KD = { comm: 'shop', bldg: 'building' }, k0 = KD[args0.kind] || args0.kind, d0 = args0.deal === 'rent' ? 'rent' : 'sale', rf = REFS.slice().reverse().find(z => z.kind === k0 && z.deal === d0) || (k0 !== 'land' && REFS.slice().reverse().find(z => !z.unit && z.deal === d0)) || null;
          if (rf) { const day = String(E.today || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)), from = `${+day.slice(0, 4) - 1}${day.slice(4)}`, keep = Object.fromEntries(Object.entries(args0).filter(([k, v]) => v != null && /^(kind|deal|region|dong|area|area_min|area_max|area_over|area_under|py|py_min|py_max|pyeong|lease|use|zone|place_src|place_said|kind_changed)$/.test(k))), jm = k0 === 'land' ? args0.jimok || rf.jimok : '';
            const go = async p => { const lo = Math.round(rf.v * (1 - p)), hi = Math.round(rf.v * (1 + p)); simNow = `비슷한 가격은 앞에서 본 ${rf.what} ${ACON.koM(rf.v)}의 위아래 ${Math.round(p * 100)}%인 ${ACON.koM(lo)}~${ACON.koM(hi)}으로 봤어요${p > 0.2 ? '(위아래 20% 안에는 신고된 거래가 없어 넓혔어요)' : ''}. 최근 1년 신고된 거래예요.`; try { return await run1('area_trades', Object.assign({}, keep, jm ? { jimok: jm } : {}, { from, to: day }, rf.unit ? { ppy_min: lo, ppy_max: hi } : { price_min: lo, price_max: hi })); } finally { simNow = ''; } };
            const none = r => !!(r && r.ok && (ACON.lookup(r) === 'zero' || (r.value && r.value.range && r.value.range.n === 0))); let r1 = await go(0.2); if (none(r1)) { const r2 = await go(0.5); if (r2 && r2.ok && !none(r2)) { const u1 = used.find(u => u.r === r1 || (u.tool === 'area_trades' && none(u.r))); if (u1) u1.auto = 1; r1 = r2; } } return r1; } }
        const said0 = (args0 || {}).place_said || ''; if (LEAN0 && T.lifeArea && args0 && args0.region) { const nm = String(args0.name || (args0.danji && args0.danji.apt) || '').replace(/\s*(아파트|오피스텔|단지)\s*$/, '').trim(); if (nm && await T.lifeArea(nm, args0, EV)) LIFEW.add(nm.replace(/\s+/g, '')); } let scopeNote = '', scopeShow = ''; if (LEAN0) { const q = ACON.check(name, args0, { now: t, before: uAll, here: String((info && info.here) || '') || hereTold(), guName: c => { const B = BJDX(); return B && B.g && B.g[c] ? `${((B.sd || {})[String(c).slice(0, 2)] || [''])[0]} ${B.g[c]}`.trim() : ''; }, place: placeCodes, places: placesIn, area: AREQ, kinds: x => typesIn(x, ''), pend: pendOf(), pending: askedPlace(String(((turns || []).filter(x => x.r === 'b').pop() || {}).t || '')), did: used.filter(u => u.r && u.r.ok).map(u => [u.args.region, u.args.dong].filter(Boolean).join(' ') || String(u.args.q || '')).filter(Boolean), hasDong: !!((T.TOOLS[name].args || {}).dong), placeWord: w => { const z = String(w || '').replace(/\s+/g, ''); if (z.length < 2) return false; if (!PWORD) { PWORD = new Set(); const B = BJDX(); if (B && B.d) Object.values(B.d).forEach(L => (Array.isArray(L) ? L : []).flat().forEach(d => { if (typeof d === 'string') PWORD.add(d); })); (E.sggList || []).forEach(g => String(g.name).split(' ').forEach(n => { PWORD.add(n); if (n.length > 2) PWORD.add(n.replace(/(시|군|구)$/, '')); })); } const G0 = E.G || root.JDJ_GUIDE_CORE; return PWORD.has(z) || !!(G0 && G0.placeOf && (p => p && p.w === z)(G0.placeOf(z))) || LIFEW.has(z); }, botSaid: turns.filter(x => x.r === 'b').slice(-6).map(x => String(x.t)), seenList: HIST.length > 1 ? histText().replace(/^<[^>]*>\s*/, '').replace(/\s*\(사용자가[^]*$/, '') : '', lastKinds: LASTK, lastWide: !!(HPT.length && !/ /.test(HPT[HPT.length - 1].place)), money: MONEY, source: srcOfNum }); if (q.stop) { const r0 = withLook(name, Object.assign({ again: 1 }, q.stop)); used.push({ tool: name, args: Object.assign({}, args0), r: r0 }); return r0; } args0 = q.args; scopeNote = [q.scope, simNow && '이미 비슷한 가격으로 거른 거래예요 — 기준을 되묻지 말고 이 거래들을 보여 주세요'].filter(Boolean).join(' · '); scopeShow = [q.show, simNow].filter(Boolean).join(' ');
          /* 말한 곳이 법정동이 아닌 생활권 이름(광교·운정)인데 시·군·구로만 부름: 그 이름을 dong 에 넣게('수원 광교'를 영통구 전체 값으로 견줘 결론이 반대이던 것 — 1/2 실제 AI) */
          if (said0 && args0.region && !args0.dong && !args0.near && (T.TOOLS[name].args || {}).dong && T.lifeArea) { for (const w0 of String(said0).split(/[\s,·]+/)) { let w = ''; for (const z of [w0, w0.replace(/(이랑|랑|하고|에서|에는|에|의|은|는|이|가|도|쪽|과|와)$/, '')]) if (!w && z.length >= 2 && String(args0.region).indexOf(z.replace(/(시|군|구)$/, '')) < 0 && await T.lifeArea(z, args0, EV)) w = z; if (w) { const r0 = withLook(name, { ok: false, again: 1, why: 'place_dong', value: { msg: `사용자가 말한 곳은 '${w}'이에요 — dong 에 '${w}'을(를) 넣어 다시 부르세요(법정동 묶음으로 바꿔 조회해요). ${String(args0.region).split(' ').pop()} 전체 값을 '${w}' 값처럼 쓰면 안 돼요` } }); used.push({ tool: name, args: Object.assign({}, args0), said: String(said0), r: r0 }); return r0; } } } }
        /* 계산 도구의 금액·금리·기간: AI 는 숫자를 대상마다 나눠 적고(things), 어느 것을 계산에 쓰는지는 프로그램이 정함(asst-contract money) */
        let roleNotes = [], reads = [], homeQ = null; if (LEAN0 && ACON.SLOTS[name]) { const q = ACON.money(name, args0, { placeKey: x => (L => (L.length ? L[L.length - 1].codes.slice().sort().join() + '|' + (L[L.length - 1].dong || '') : ''))(placesIn(x).filter(p => p && (p.codes || []).length)), again: !used.some(u => u.r && u.r.ok && ACON.DATA.test(u.tool)) || used.some(u => u.tool === name && u.r && u.r.why === 'not_asked'), cap: capOf(), roleAsked: used.some(u => u.tool === name && u.r && u.r.why === 'role_check'), capTried: used.some(u => u.tool === name && u.r && u.r.why === 'cap_first'), lastBot: String(((turns || []).filter(x => x.r === 'b').pop() || {}).t || ''), users: [t].concat(uAll.slice().reverse()), money: MONEYAT, last: LASTP, seen: srcOfNum });
          if (q.stop) { const r0 = Object.assign({ again: 1 }, q.stop); used.push({ tool: name, args: Object.assign({}, args0), r: r0 }); return r0; } args0 = q.args; roleNotes = q.notes; reads = q.says; homeQ = q.home || null; if (q.last) NEXTP = q.last; }
        if (!LEAN && name !== 'price_check' && !/^(danji_find|recent_trades|danji_compare)$/.test(name) && PJQ.test(String(t || '')) && !used.some(u => u.tool === 'price_check') && !used0.price_check && T.TOOLS.price_check) { const pa = pjArgs();
          if (pa) { let pr = null; try { pr = await run('price_check', pa); } catch (e) { pr = null; }
            if (pr && pr.ok && pr.value) { used0[name] = Math.max(0, (used0[name] || 1) - 1); const o0 = await run1(name, args0); return o0 && o0.value && typeof o0.value === 'object' ? Object.assign({}, o0, { value: Object.assign({}, o0.value, { price_ref: { head: pr.value.head, use: '가격 판단 질문이에요 — 이 매물 비교(price_ref.head, 같은 지역·종류 실거래)를 결론 첫 문장에 쓰고, 지역 대표값(기간·건수)을 함께 밝히세요' } }) }) : o0; } } }
        used0[name] = (used0[name] || 0) + 1;
        if (CAP[name] && used0[name] > CAP[name]) return { ok: false, why: 'limit', value: { msg: `한 번에 ${CAP[name]}곳까지만 조회해요 — 나머지 후보는 <직전 답의 집예보 자료>의 값(jeonse_med·gap_real 등)을 그대로 쓰거나, 대표 후보만 보여 주고 더 볼지 물어보세요` } };
        let args = Object.assign({}, args0 || {}); if (!rough && args.assume != null && !/경우별/.test(String(args.assume))) delete args.assume;
        /* 대출 상환: 원금·기간·금리·방식이 사용자가 말한 숫자·단위와 같은지(#984 지적 — '4억'인데 2억 8,000만으로 부른 값을 4억의 상환액이라 말함) */
        if (name === 'loan_payment' && !LEAN0) { const XC = root.JDJ_XCOST || (typeof require === 'function' ? (() => { try { return require('./asst-tool-costs.js'); } catch (e) { return null; } })() : null), G0 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
          if (XC && XC.loanArgs && G0) { const cxm = { sgg: E.sggList || [], sido: E.sidoList || [] }, money = x => ((G0.extract(String(x || ''), cxm) || {}).moneys || []).map(m => +m.v).filter(v => v > 0);
            const q = XC.loanArgs(args, { now: t, before: uAll.slice(-40).reverse(), money, known: JSON.stringify(used.filter(u => u.r && u.r.ok).map(u => u.r.value)) + ' ' + turns.filter(x => x.r === 'b').slice(-4).map(x => money(x.t).join(' ')).join(' ') });
            if (q.stop) { const r0 = Object.assign({ again: 1 }, q.stop); used.push({ tool: name, args, r: r0 }); return r0; } args = q.args; } }
        if (!rough && args.rough === 'y') delete args.rough;
        if (!LEAN) {
        /* 꼬마빌딩(대표 12/26 잠정 기준 — 운영 v2 '중구 꼬마빌딩 순위'에 6,974억 대형 건물이 1위): 사용자가 꼬마빌딩이라고 말했으면 기준을 켬(금액·면적은 AI 가 사용자 말로 넣은 값이 우선 — 도구가 빈 값만 기준으로 채움) */
        /* '비슷한 가격' 은 사용자가 말했을 때만 가운데에 가까운 순(near) — 말한 범위는 단순 필터 */
        if (name === 'nonres_rank') { if (/(비슷한|비슷하게|같은\s*가격대|그\s*가격\s*(대|정도|근처))/.test(String(t || ''))) { if (args.near == null) args.near = 'y'; } else if (args.near === 'y' && !/(비슷|가격대|근처|정도)/.test(String(t || ''))) delete args.near; }
        if (name === 'nonres_rank' && args.kind === 'building' && args.kkoma == null && [t].concat(uAll.slice(-12)).some(x => /꼬마\s*빌딩|꼬빌/.test(String(x))) && !/(대형|큰\s*빌딩|오피스\s*빌딩|빌딩\s*전체)/.test(String(t || ''))) args.kkoma = 'y';   // 최근 대화 12턴 안(운영 12/26 화순 10턴 — 7턴째 '광주 북구도 같은 기준으로'에 꼬마빌딩 기준이 빠지던 것)
        /* 필요경비 '모름'(exp_unknown)도 사용자가 모른다고 했을 때만(대표 12/24 10:50: 먼저 묻고, 모르면 추정) — AI 가 스스로 '모름'으로 넣어 묻지 않고 추정하던 것(3차 매트릭스 TAX-T7) */
        { const lbq = String(((turns || []).filter(x => x.r === 'b').pop() || {}).t || '').slice(-300), askedExp = EXP_W.test(lbq) && /(\?|요\s*$|주세요|알려|얼마)/.test(lbq);   // 비서가 필요경비를 물었고 이번 말이 '몰라요'(평가 2회차 r4 2턴 — 다시 묻던 것)
          if (args.exp_unknown === 'y' && !uSents.some(sn => EXP_W.test(sn) && EXPU.test(sn)) && !(askedExp && EXPU.test(String(t || '')))) delete args.exp_unknown;
          if (args.exp == null && args.exp_unknown == null && askedExp && EXPU.test(String(t || '')) && T.TOOLS[name].args && T.TOOLS[name].args.exp_unknown) args.exp_unknown = 'y'; }   // 같은 문장에서 필요경비(경비·수리비·중개보수·영수증)를 모른다고 했을 때만 — 다른 항목의 '없어요'는 아님
        /* 개인 조건 인자 근거 확인(3차 매트릭스 CEO-CEO#1: '결혼 2년·통장 7년'만 말했는데 AI 가 무주택·부양가족을 지어 넣어 '가점 16점'): 사용자가 그 항목을 말한 적이 없으면 빼고 도구가 되묻게 */
        /* 새 구조: 집 수·첫 집은 낱말 규칙 대신, 그렇게 말한 사용자 글이 실제로 있는지만('생애 처음으로'를 규칙이 몰라 첫 집을 지우고 1·2·3채 표를 보이던 것 — 1/2 실제 AI) */
        /* 취득세의 전용 85㎡ 초과 여부: 이번 말에 면적이나 그 집을 가리키는 말이 없으면 AI 가 넣은 값을 빼고, 도구가 두 경우를 함께 냄(6억 첫 집에 묻지 않은 '초과'를 넣어 620만 원만 답하던 것) */
        if (LEAN0 && name === 'acq_tax' && (args.over85 != null || args.area != null)) { const AW = /\d\s*(㎡|평|제곱)|국민\s*평형|국평|85/, ref = /(그|이|저|여기|방금|위)\s*(집|단지|아파트|빌라|매물|거)|번째/.test(String(t || '')), okA = AW.test(String(t || '')) || (ref && [t].concat(uAll).some(u => AW.test(String(u)))) || (args.area != null && ref); if (!okA) { delete args.over85; delete args.area; } }
        const ownT = LEAN0 && /^(acq_tax|closing_costs)$/.test(name); if (ownT) { const z = String(args.own_said || '').replace(/\s+/g, ''), okO = z.length > 1 && [t].concat(uAll).some(u => String(u).replace(/\s+/g, '').indexOf(z) >= 0); if (!okO) ['houses', 'first', 'temp', 'own'].forEach(k => { if (!(k === 'houses' && KINDS_NONHOUSE.test(String(args.kind || '')))) delete args[k]; }); } delete args.own_said;
        const PF = ownT || (LEAN0 && ACON.SLOTS[name]) ? null : PERSONAL[name]; if (PF) Object.keys(PF).forEach(k => {
          if (args[k] == null) return;
          const sn = uSents.find(x => PF[k].test(x));   // 그 항목을 말한 가장 최근 문장
          if (!sn) { delete args[k]; return; }
          /* 값 대조(독립 검토 12/24 23:33: '부양가족 1명'인데 AI 가 2 · '부모님과 따로 살아요'인데 부양가족 2): 숫자 항목은 그 문장의 값과 같아야, 부정·불확정이면 뺌 → 도구가 되물음 */
          const said = NUMOF[k] ? NUMOF[k](sn) : undefined;
          if (said === null) { delete args[k]; return; }
          const st = STRONG[k] ? STRONG[k](sn) : undefined;
          if (st !== undefined) { if (k === 'acc_years' || k === 'acc_months') { if (k === 'acc_months') args[k] = st; else if (+args[k] !== Math.floor(st / 12)) delete args[k]; } else args[k] = st; return; }   // 바로 붙은 명시값만 사용자 말 그대로
          if (said !== undefined && +args[k] !== said) delete args[k];   // 느슨하게 찾은 값과 다르면 덮어쓰지 않고 빼서 도구가 물음   // 사용자가 그 문장에서 말한 값으로(6차: AI 가 '아내 1명'을 2명으로 — 빼고 다시 묻지 않고 사용자 말 그대로 · 값의 출처 = 사용자 문장)
        });
        /* 본인 통장 기간: AI 가 비웠거나 지운 뒤 사용자가 그 기간을 말했으면 사용자 말 그대로(값의 출처 = 사용자 문장) — '배우자 통장 없음' 뒤에도 본인 7년 2개월 유지 */
        if (name === 'chungyak' && args.acc_months == null && args.acc_years == null && args.no_acc !== 'y') { const sn = uSents.find(x => OWN_ACC.test(x) && /통장|청약\s*(저축|예금)|주택\s*청약/.test(x) && NUMOF.acc_months(x) != null); if (sn) args.acc_months = NUMOF.acc_months(sn); }
        /* 지역 글 정리(3차 매트릭스 — '송도동 빌라 전세가율'·'민락동'처럼 동 이름만 온 지역을 도구마다 따로 못 읽던 것): 법정동 사전으로 동 → 시·군·구 하나면
           region 은 '시·도 시·군·구', dong 칸이 있는 도구는 dong 에 동 이름 — 모든 지역 도구에 같은 규칙(AI 가 고른 동을 바꾸지 않고 구만 채움) */
        /* 같은 이름 지역(광주 — 광주광역시·경기 광주시, 남구·중구처럼 여러 시·도에 있는 구): 도구 계약으로 확인(대표 12/26 09:38 '광주 오피스텔 2억'을 한 곳으로 짐작해 답하던 것).
           사용자 말(가장 최근부터)에 어느 곳인지 있으면 그곳으로, 없으면 계산하지 않고 need region(후보 이름) → AI 가 되물음. 규칙이 먼저 답하지 않음 */
        if (T.TOOLS[name].args && T.TOOLS[name].args.region && typeof args.region === 'string' && E.sggList) {
          const G0 = E.G || root.JDJ_GUIDE_CORE, cx = { sgg: E.sggList || [], sido: E.sidoList || [] }, ex0 = G0 && G0.extract ? G0.extract(args.region + (args.dong ? ' ' + args.dong : ''), cx) : null;
          if (ex0 && !ex0.region && ex0.cityChoice && ex0.cityChoice.amb) {
            let fix = null; for (const sn of uSents) { const ex1 = G0.extract(sn, cx); if (ex1 && ex1.region && ex1.region.code) { const nm = String(ex1.region.name || ''), cn = String(ex0.cityChoice.name || '').replace(/시$/, ''); if (nm.indexOf(cn) >= 0 || (ex0.cityChoice.districts || []).some(d => d.code === ex1.region.code)) { fix = (ex1.region.sido ? ex1.region.sido + ' ' : '') + nm; break; } }
              if (ex1 && !ex1.region && ex1.sido && ex1.cityChoice && !ex1.cityChoice.amb && String(ex1.cityChoice.name || '').indexOf(String(ex0.cityChoice.name || '').replace(/시$/, '')) >= 0) { fix = String(ex1.cityChoice.name); break; } }
            if (fix) args.region = fix;
            else { const opts = ex0.cityChoice.gj || /^광주시?$/.test(String(ex0.cityChoice.name || '')) ? ['광주광역시', '경기 광주시'] : (ex0.cityChoice.lab || []).slice(0, 5); const o = { ok: false, why: 'need', need: ['region'], value: { said: args.region, options: opts }, ask: { key: 'region', t: `‘${ex0.cityChoice.name}’은(는) ${opts.join(' · ')} 여러 곳이 있어요. 어느 곳인가요?`, why: '이걸 여쭤보는 이유: 같은 이름이라도 곳마다 거래 자료와 시세가 완전히 달라서, 한 곳으로 짐작하면 숫자가 틀려져요' } }; used.push({ tool: name, args, r: o }); return o; } } }
        if (T.TOOLS[name].args && T.TOOLS[name].args.region && typeof args.region === 'string') {
          const rf = regionFix(args.region); if (rf) { args.region = rf.region; if (T.TOOLS[name].args.dong && !args.dong) args.dong = rf.dong; else if (!T.TOOLS[name].args.dong) args.region = rf.region + ' ' + rf.dong; }
        }
        /* 사용자가 동까지 말했는데 AI 가 구만 넣은 경우(대표 지인 12/27 '성북동 10억 이하 빌라' → nonres_rank region 성북구, dong 없음 — 성북구 전체 목록):
           이번 말의 'OO동' 낱말이 혼자서 같은 시·군·구로 풀리면 dong 을 채움(동 단위 유지) */
        if (T.TOOLS[name].args && T.TOOLS[name].args.dong && T.TOOLS[name].args.region && typeof args.region === 'string' && !args.dong && E.sggList) { const G2 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
          if (G2 && G2.extract) { const cx = { sgg: E.sggList || [], sido: E.sidoList || [] }, eR = G2.extract(String(args.region), cx), rc = eR && eR.region ? String(eR.region.code) : '';
            const toks = (String(t || '').match(/(?:^|\s)([가-힣]{2,6}\d?가?동)(?=\s|$|[,.?!]|에|의|은|는|쪽|근처|에서)/g) || []).map(x => x.trim());
            for (const tk of toks) { if (String(args.region).indexOf(tk) >= 0) continue; const e1 = G2.extract(tk, cx); if (rc && e1 && e1.region && String(e1.region.code) === rc) { args.dong = tk; break; } } } }
        // 청약 가점 범위(14~76점 등)도 사용자가 대충을 원할 때만 — 아니면 빠진 항목을 물음(ChatGPT 18:33 반례)   // '경우별 비교'(1·2·3주택 표)는 가정이 아니라 비교 — 통과
        /* 'N억대'·'N천만 원대' 가격대(engine #333 N-7#1: '전남 순천 아파트 1억대'에 AI 가 상한만 넣어 5,600만~9,100만 원이 나오던 것): 사용자가 가격대를 말했고
           AI 가 하한을 비웠으면 그 가격대의 하한·상한을 채움 — AI 상한이 그 가격대 밖(더 크거나 하한보다 작음)이면 다른 뜻으로 보고 건드리지 않음 */
        const PB = { budget_search: ['min', 'max'], nonres_rank: ['price_min', 'price_max'] }[name];
        if (PB && T.TOOLS[name].args && T.TOOLS[name].args[PB[0]] && args[PB[0]] == null) {
          const band = x => { const m = /(\d{1,2})\s*억\s*(?:원\s*)?대/.exec(x); if (m) return [+m[1] * 1e4, (+m[1] + 1) * 1e4 - 1]; const k = /(?:^|[^\d억])([1-9])\s*천\s*(?:만\s*)?(?:원\s*)?대/.exec(x); return k ? [+k[1] * 1000, (+k[1] + 1) * 1000 - 1] : null; };
          /* 가격대는 가장 최근에 금액을 말한 문장에서만(ChatGPT P0 12/26 8086818928: '광주 오피스텔 4억대' 뒤 '대전 아파트 5억 이하'에 앞 주제 4억대를 다시 살려 max 50000 → 4억~4억 9,999만) */
          const G1 = E.G || root.JDJ_GUIDE_CORE, hasM = x => /\d\s*(억|천|만)|[일이삼사오육칠팔구십]\s*억/.test(String(x || '')), lastM = uSents.find(hasM);
          const bs = lastM ? band(String(lastM)) : null, hi0 = +args[PB[1]] || 0;
          if (bs && (!hi0 || (hi0 >= bs[0] && hi0 <= bs[1] + 1))) { args[PB[0]] = bs[0]; args[PB[1]] = bs[1]; }
        }
        }
        /* 주소 번지: 서버가 AI 에 보내기 전 번지를 ○로 가림(개인정보) → 조회는 이 기기에서 사용자가 쓴 원래 주소로(v1 과 같은 방식 · 12/24 v2 매트릭스 '회진리 산 23번지'가 '주소를 찾지 못했어요') */
        /* 지번으로 건물 찾기(대표 12/25 13:17): 서버가 AI 에 보내기 전 번지를 ○로 가리므로, 지번은 이 기기에서 사용자가 쓴 원래 글에서 — 동 바로 뒤 지번만(이번 문장 → 없으면 대화 앞 문장) */
        if (name === 'lot_lookup') { const LT = root.JDJ_XLOT || (typeof require === 'function' ? (() => { try { return require('./asst-lot.js'); } catch (e) { return null; } })() : null);
          const L = LT && LT.lotInText ? [t].concat(uAll.slice().reverse()).map(x => LT.lotInText(x)).find(Boolean) : null;
          const tk = String(args.jibun || '').match(/지번건물\d+/) || String((args0 || {}).name || '').match(/지번건물\d+/), ref = tk && LOTREF[tk[0]];
          if (ref) { args.jibun = ref.jibun; if (ref.dong) args.dong = ref.dong; if (ref.code) args.code = ref.code; }
          else if (L) { args.jibun = (L.san ? '산 ' : '') + L.main + (L.sub ? '-' + L.sub : ''); if (!args.dong) args.dong = L.dong; } else if (!/\d/.test(String(args.jibun || ''))) delete args.jibun; }
        if (!LEAN) {
        /* 양도세 보유·거주 기간은 사용자 말 그대로(12/25 사용자 점검 P0 '10억에 사서 15억에 팔아, 1주택이고 2년 보유 2년 거주' → AI 가 산 날 '2024-12' 를 지어내 그달 말일로 1년 11개월·60% 세율):
           사용자가 산 날(연도)을 말하지 않고 'n년 보유'만 말했으면 hold_months 로(도구가 판 날 기준 정확히), 'n년 거주'는 rs_months 로. 이번 말 → 앞 말 순으로 가장 최근 값 */
        if (name === 'transfer_tax') { const ATH = (T && T.HOLD_RS) ? T : (root.JDJ_ATOOLS || (typeof require === 'function' ? require('./assistant-tools.js') : {})), TX = ATH.HOLD_RS([t].concat(uAll.slice().reverse()));
          if (TX.hold != null) { args.hold_months = TX.hold; delete args.acq; }
          if (TX.rs != null) { args.rs_months = TX.rs; delete args.live; } }
        /* 공용 인자 검증(대표 12/26 '도구 인자는 공용 검증 함수 하나로' · #333 HOLD P0 '토지 필요경비 1천→2천 정정해도 카드 세액 불변'):
           ① 원 단위로 넣은 금액(10,000,000 = 1천만 원)은 만 원 단위로 — 그대로 두면 도구 범위 검사에서 빠져 필요경비 0원으로 계산되던 것
           ② 사용자가 말한 필요경비는 가장 최근 말의 값 그대로(AI 가 빼거나 앞 값으로 두면 사용자 말로) */
        argFix(name, args, T.TOOLS[name].args || {}, uSents);
        priceArgsFix(name, args, uSents);
        /* 월세 상한 단위(7회차 qa0402-1 — '월세 65 이하'를 rent_max 65000 으로 넣어 '월세 65,000만 원 이하'가 도구 글·되묻기에 들어감): 월세는 만 원 단위라 1,000 넘으면
           사용자 말의 '월세 N(만 원)'으로, 없으면 1,000·10,000 으로 나눠 맞는 값으로(보증금 칸에 같은 값이 들어갔으면 비움) */
        if ((name === 'budget_search' || name === 'nonres_rank') && +args.rent_max > 1000) { const old = +args.rent_max, us = uSents.join(' ').replace(/(\d),(?=\d{3})/g, '$1');
          const m = /월세\s*(\d{1,4})(?:\s*만\s*원?|만)?\s*(?:원\s*)?(이하|까지|이내|미만|정도|짜리|$|[^\d억천])/.exec(us); let nv = m && +m[1] > 0 && +m[1] <= 1000 ? +m[1] : old % 10000 === 0 && old / 10000 <= 1000 && old / 10000 >= 5 ? old / 10000 : old % 1000 === 0 && old / 1000 <= 1000 ? old / 1000 : 0;
          if (nv) { args.rent_max = nv; if (+args.max === old) args.max = +args.deposit_max > 0 ? +args.deposit_max : 0; } }
        }
        /* ⑤ 앞 단계: 이 대화의 단지 찾기 결과에 없는 단지가 오면 같은 이름·사용자 지역으로 한 번 찾아 같은 단지(지역코드·이름)인지 확인 — 같으면 그대로, 다르면 막음 */
        { const sp = (T.TOOLS[name] || {}).args || {}; for (const k of Object.keys(sp)) { const d = args[k]; if (sp[k].type !== 'danji' || !d || typeof d !== 'object' || !E.findDanji || DJSEEN.has(djKey(d)) || DJCHK[djKey(d)]) continue;
          const G1 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null), ur = G1 ? userRegion(uSents, G1, x => (G1.spokenFix ? G1.spokenFix(String(x || '')).text : String(x || ''))) : null;
          let x = null; try { x = await T.run({ id: 'v2dj', tool: 'danji_find', args: Object.assign({ name: String(d.apt || '') }, ur ? { region: ur.said } : {}) }, EV); } catch (e) { x = null; }
          if (x && x.ok && x.value && djKey(x.value) === djKey(d)) DJCHK[djKey(d)] = { code: String(x.value.code), dong: x.value.dong || '', apt: x.value.apt }; } }
        /* '○○ 아파트 40평대 시세'처럼 면적대를 말한 시세 질문은 흐름(price_trend)·지역 시세(market_lookup) — 둘 다 평형대를 못 가림 — 이 아니라 그 면적대 거래(대표값 + 단지별 최근 거래)로(대표 12/29 21:56).
           지역은 이번 질문에 적힌 곳 먼저. 지역·기간·면적 대조(아래 guardArgs·areaCheck)보다 앞에서 바꿔 같은 규칙을 그대로 받게(기간이 빠지던 것 — ChatGPT #976). 오름·내림을 물은 질문·단지 하나를 물은 질문은 그대로 */
        if (!LEAN && (name === 'price_trend' || name === 'market_lookup') && AREQ && T.TOOLS.area_trades && /(시세|얼마|가격)/.test(t) && !/(오르|내리|떨어|흐름|상승|하락|전망|추이|추세)/.test(t)) {
          const A1 = AREQ.areasOf ? AREQ.areasOf(t, 'apt') : [], kd0 = typesIn(t, '');
          const Gb = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null), gx = x => { let e = null; try { e = Gb && Gb.extract ? Gb.extract(String(x || ''), { sgg: E.sggList || [], sido: E.sidoList || [] }) : null; } catch (er) { e = null; } return e && e.region ? `${e.region.sido || ''} ${e.region.name}`.trim() : ''; };
          /* 이번 질문에 적힌 곳이 하나면 그곳, 둘 이상이면(비교) AI 가 부른 곳이 그중 하나일 때 그대로 — 두 곳을 한 곳 값으로 덮지 않게(#976) */
          const src = [args.region, args.dong].filter(Boolean).join(' ') || String(args.q || ''), TP = placesOf(t, gx), sp = placeIn(src), sr = sp ? sp.region : gx(src), nz = z => String(z || '').replace(/\s+/g, ''), hitP = TP.filter(p => nz(p.region) === nz(sr) && (!sp || !p.dong || dongEq(p.dong, sp.dong)));
          const P1 = TP.length === 1 ? TP[0] : TP.length > 1 ? (hitP.length === 1 ? hitP[0] : sp && hitP.length ? { region: sr, dong: sp.dong } : null) : sr ? { region: sr, dong: sp ? sp.dong : '' } : null;
          const rf = P1 && P1.dong ? P1 : null, rg = P1 ? P1.region : '';
          /* 시·군·구 하나로 정해질 때만(시·도 전체는 거래 목록이 없음). market_lookup 은 지역 시세일 때만(단지 이름이 적힌 질문은 그 도구 몫) */
          if (A1.length === 1 && rg && (!kd0.length || (kd0.length === 1 && kd0[0] === 'apt')) && (name === 'price_trend' || !danjiSaid(t))) {
            name = 'area_trades'; args = Object.assign({ kind: 'apt', deal: /(전세|월세|전월세|반전세|임대)/.test(t) && !/매매/.test(t) ? 'rent' : 'sale', region: rg }, rf ? { dong: rf.dong } : typeof args.dong === 'string' && args.dong ? { dong: args.dong } : {}, args.months != null ? { months: args.months } : {}, AREQ.argsOf(A1[0])); } }
        if (!LEAN) { const gd = guardArgs(name, args, uSents, t, used); if (gd) { used.push({ tool: name, args, r: gd }); return gd; } }
        if (!LEAN && AREQ && AREQ.pyCheck) { const pc = AREQ.pyCheck(name, args, t, uAll.slice().reverse(), used); if (pc && pc.stop) { used.push({ tool: name, args, r: pc.stop }); return pc.stop; } }   // 평형대(공급)·전용면적 기준을 질문 말로 확정
        let areaNote = ''; if (AREQ && !LEAN) { const ac = AREQ.areaCheck(name, args, T.TOOLS[name].args || {}, t, uAll.slice().reverse(), used); if (ac && ac.stop) { used.push({ tool: name, args, r: ac.stop }); return ac.stop; } areaNote = (ac && ac.note) || ''; }
        if (!LEAN) {
        /* 이번 질문의 동·지목과 분명히 다른 인자(기간은 위 guardArgs 가 말한 값으로 고침 · ChatGPT #914 HOLD — '성성동 지목 답' 질문에 두정동·전 자료로 평수 계산): 그 조건으로 다시 부르게(판정은 asst-facts 한 곳). 맞는 조건으로 이미 받은 뒤 더 부르는 비교 조회는 그대로 */
        { const F = AFX(), G2 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
          if (F && F.argConflict && G2 && G2.extract && typeof args.region === 'string') { let c0 = ''; try { const e = G2.extract(args.region, { sgg: E.sggList || [], sido: E.sidoList || [] }); c0 = e && e.region ? String(e.region.code) : ''; } catch (e) { c0 = ''; }
            const ck = a => F.argConflict(name, a, t, BJDX(), c0), m0 = ck(args);
            if (m0 && !used.some(x => x.tool === name && x.r && x.r.ok && !ck(x.args))) { const cf = { ok: false, why: 'cond_conflict', value: { msg: m0 } }; used.push({ tool: name, args, r: cf }); return cf; } } }
        /* 앞 후보의 평형 이어 쓰기(12/25 점검 #654-7 '거기 최근 실거래 보여줘' → 후보 59㎡ 가 84㎡ 로 바뀜): 이번 말에 면적·평형을 말하지 않았으면 후보 표의 전용면적으로 */
        if (name === 'recent_trades' && args.danji && typeof args.danji.apt === 'string' && !/(\d+\s*(㎡|m2|제곱|평)|평형|소형|대형|중형)/.test(t)) {
          const c0 = CANDS.get(String(args.danji.apt).trim()); if (c0 && !c0.dup && c0.area > 0) args.area = Math.round(c0.area);
        }
        }
        if (name === 'parcel_info') { const AP = root.JDJ_APARCEL || (typeof require === 'function' ? (() => { try { return require('./asst-parcel.js'); } catch (e) { return null; } })() : null);
          const pp = AP && ((AP.want && AP.want(t)) || (AP.parse && AP.parse(t))); if (pp && pp.addr) args.addr = pp.addr; }
        /* 후보 이름이 온 세금·비용 계산은 그 후보의 도구 값으로(값의 출처 = 도구 결과): 가격·면적, 부대비용의 전세는 신규 대표값(사례 1건·지어낸 값이면 뺌).
           사용자가 이번 문장에 금액을 직접 말했으면 그 금액을 따름(바꾸지 않음) */
        if ((name === 'closing_costs' || name === 'acq_tax') && typeof (args0 || {}).apt === 'string' && CANDS.size) {
          const c0 = CANDS.get(String(args0.apt).trim()), saidMoney = /\d\s*(억|천만|만\s*원|만원)/.test(t);
          if (c0 && !c0.dup && !saidMoney) {
            if (+args.price !== c0.price) { args.price = c0.price; args.bound = 1; }
            if (c0.area && args.area == null && args.over85 == null) args.area = c0.area;
            if (name === 'closing_costs' && args.jeonse != null) { if (c0.jeonse_med != null) { if (+args.jeonse !== c0.jeonse_med) { args.jeonse = c0.jeonse_med; args.bound = 1; } } else if (!/전세|보증금/.test(t) || c0.one === +args.jeonse) delete args.jeonse; }
          }
          if (name === 'acq_tax') delete args.apt;
          delete args.bound;
        }
        if (!LEAN) {
        /* AI 가 지역만 넣고 사용자가 이번 문장에 말한 동을 뺀 경우(7차 운영 V-G2#1 '부산 해운대구 좌동' → region 해운대구만, 좌동 후보 0곳): 동 칸이 있는 도구는 사용자 말의 동으로(그 구 안의 동일 때만) */
        if (T.TOOLS[name].args && T.TOOLS[name].args.dong && !args.dong && typeof args.region === 'string') {
          const B = root.JDJ_BJD || (typeof require === 'function' ? (() => { try { return require('./bjd.json'); } catch (e) { return null; } })() : null);
          const MK = root.JDJ_AMKT || (typeof require === 'function' ? (() => { try { return require('./asst-market.js'); } catch (e) { return null; } })() : null);
          const R = B && MK && MK.regionFind ? MK.regionFind(t, B) : null;
          if (R && R.dong && R.codes && R.codes.length === 1) { const gname = String((B.g || {})[R.codes[0]] || ''); if (gname && String(args.region).replace(/\s+/g, '').indexOf(gname.split(' ').pop()) >= 0) args.dong = R.dong; }
        }
        }
        /* 시·군·구 이름만 온 세금·비용 도구(7차 사전 J5#3: gu '노원구'만 넣어 시·도를 몰라 조정대상지역 '아니요'로 1% — 같은 대화 앞 답은 8%): 법정동 사전으로 코드 하나면 code 채움(같은 이름 구가 여럿이면 대화 지역·질문으로 가림, 그래도 여럿이면 그대로) */
        if (T.TOOLS[name].args && T.TOOLS[name].args.code && !args.code && typeof args.gu === 'string' && args.gu.trim()) { const cd = guCode(args.gu, [args.region, talkRegion, t].filter(Boolean).join(' ')); if (cd) args.code = cd; }
        /* 부대비용에서 빠진 것이 집 수(own)뿐이면 없음·1채·2채 이상을 모두 계산해 표 재료로(취득세 경우별과 같은 방식 — 한 가정으로 결론 내지 않음) */
        /* 주택담보대출 계산(loan_limit)은 주택 전용 — 대화 대상이 상가·토지·건물·오피스텔이면 주택 LTV 카드를 내지 않음(전국 대화 시험 N-4#3: 천안 상가 5억에 '무주택 LTV 70% 3억 5천' 주택 카드가 붙던 것).
           대상 판단은 사용자 말(최근 말 → 이전 말 순)에서 — 이번 말에 주택 낱말이 있으면 주택으로 봄 */
        if (!LEAN && name === 'loan_limit') { const HOUSE = /(아파트|빌라|주택|단독|다가구|집을|집\s|내\s*집)/, NONH = /(상가|토지|땅|건물|꼬마\s*빌딩|농지|공장|창고|오피스텔|지식산업센터)/;
          const k = [t].concat(uAll.slice().reverse()).find(x => HOUSE.test(x) || NONH.test(x)); if (k && NONH.test(k) && !HOUSE.test(t)) {
            const r0 = { ok: false, why: 'gap', value: { kind: (NONH.exec(k) || [])[1], msg: '이 계산(주택담보대출 LTV·DSR)은 주택 전용이에요. 상가·토지·건물·오피스텔 대출은 은행이 감정가·담보인정비율·임대수익(RTI)·소득을 따로 심사해 정해서 숫자로 계산하지 않았어요 — 대신 comm_loan 도구(price 매매가, 월 임대료·금리는 말했을 때만)를 불러 규정 상한(LTV 70%·RTI 1.5배) 기준 일반 범위를 출처·확인 날짜와 함께 말하고, 줄어드는 요인과 "정확한 한도는 은행 심사"를 안내하세요' } };
            used.push({ tool: name, args, r: r0 }); return r0; } }
        /* 후보 전부 계산(7차·8차 '후보 전부 비교해 줘'가 한 턴 6곳에서 멈추던 것 — 한 왕복 도구 6개·한 턴 closing_costs 6회): all=y 이면 이 대화 최근 후보 전부를
           화면이 같은 도구(closing_costs)로 한 번에 계산해 한 결과로 — 가격·면적·전세 대표값은 후보의 도구 값, 집 수를 모르면 없음·1채·2채 이상 경우별 */
        if (name === 'closing_costs' && (args.all === 'y' || args0 && args0.all === 'y') && LASTC.length) {
          const owns = args.own ? [args.own] : ['none', 'one', 'multi'], OWN_KO = { none: '지금 집 없음', first: '생애 첫 집', one: '지금 1채(일시적 2주택)', multi: '지금 2채 이상' };
          const rows = [];
          for (const nm of LASTC.slice(0, 30)) { const c0 = CANDS.get(nm); if (!c0 || c0.dup) continue;
            const row = { apt: nm, dong: c0.dong || undefined, area: c0.area, price: c0.price, jeonse: c0.jeonse_med, gap: c0.jeonse_med != null ? c0.price - c0.jeonse_med : undefined, by_own: {} };
            for (const ow of owns) { let x = null; try { x = await T.run({ id: 'v2all', tool: 'closing_costs', args: Object.assign({ price: c0.price, own: ow }, c0.area ? { area: c0.area } : {}, c0.jeonse_med != null ? { jeonse: c0.jeonse_med } : {}, c0.code ? { code: c0.code } : {}) }, EV); } catch (e) { x = null; }
              if (x && x.ok && x.value) row.by_own[ow] = { acq_total: x.value.acq_total, total: x.value.total, cash_with_acq: x.value.cash ? x.value.cash.cash_with_acq : undefined, cash_with_all: x.value.cash ? x.value.cash.cash_with_all : undefined, keep_acq_total: x.value.keep ? x.value.keep.acq_total : undefined, keep_heavy: x.value.keep ? !!x.value.keep.heavy : undefined }; }   // 지금 1채면 일시적 2주택 값 + 기존 집을 계속 가질 때(keep — 중과 여부) 값도
            { const XC = root.JDJ_XCOST || (typeof require === 'function' ? (() => { try { return require('./asst-tool-costs.js'); } catch (e) { return null; } })() : null); const rk = XC && XC.jeonseRisk && row.jeonse != null ? XC.jeonseRisk(row.price, row.jeonse) : null; if (rk) row.risk = rk; }
            rows.push(row); }
          const wn = v => { const m = Math.round(+v || 0), e = Math.floor(Math.abs(m) / 1e4), r0 = Math.abs(m) % 1e4, sg = m < 0 ? '-' : ''; return !m ? '0원' : sg + (e && r0 ? `${e}억 ${r0.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r0.toLocaleString('ko-KR')}만 원`); };
          const noJ = rows.filter(r => r.jeonse == null).length;
          const r0 = { ok: true, tool: 'closing_costs', value: { all: 1, n: rows.length, owns: owns.map(o => ({ own: o, ko: OWN_KO[o] })), rows, label_with_acq: '갭 + 취득세(지방교육세 등 포함)', label_with_all: '갭 + 취득세 + 중개보수·인지세·등기·법무사(국민주택채권 제외)',
              note: `후보 ${rows.length}곳 전부를 같은 도구로 계산했어요${noJ ? ` — 신규 전세 대표값이 없는 ${noJ}곳은 갭 없이 취득세·부대비용만` : ''}${args.own ? '' : ' · 집 수를 몰라 경우별(없음·1채·2채 이상) — 어느 경우인지 물으세요'}` },
            basis: rows.slice(0, 8).map(r => `${r.apt} 매매 ${wn(r.price)}${r.gap != null ? ` · 갭 ${wn(r.gap)}` : ''} · ${owns.map(o => r.by_own[o] ? `${OWN_KO[o]} 취득세 ${wn(r.by_own[o].acq_total)}${r.by_own[o].cash_with_acq != null ? `·갭+취득세 ${wn(r.by_own[o].cash_with_acq)}` : ''}${r.by_own[o].keep_acq_total != null ? `(기존 집을 계속 가지면 취득세 ${wn(r.by_own[o].keep_acq_total)}${r.by_own[o].keep_heavy ? ' 중과' : ''})` : ''}` : '').filter(Boolean).join(' / ')}`),
            asOf: '규칙 확인일 — 부대비용 계산(tax/cost/)과 같은 함수' };
          /* 화면 표(모든 후보 — AI 글 아래에 같은 숫자로) */
          const o1 = owns[0];
          r0.tbl = { cap: `후보 ${rows.length}곳 전세 끼고 필요한 돈 — ${OWN_KO[o1]}${owns.length > 1 ? ' 기준(다른 경우는 위 글)' : ''}`, head: ['단지', '매매', '신규 전세', '갭', '갭+취득세', '부대비용까지'],
            rows: rows.map(r => { const b = r.by_own[o1] || {}; return [r.apt, wn(r.price), r.jeonse != null ? wn(r.jeonse) : '대표값 없음', r.gap != null ? wn(r.gap) : '-', b.cash_with_acq != null ? wn(b.cash_with_acq) : (b.acq_total != null ? `취득세 ${wn(b.acq_total)}` : '-'), b.cash_with_all != null ? wn(b.cash_with_all) : (b.total != null ? `부대비용 ${wn(b.total)}` : '-')]; }) };
          /* 깡통전세 위험 신호(메인 12/26): 갭 0 이하·전세가율 90% 이상 후보는 표에 '위험' 표시 + 첫머리 안내 + 전세 안전 점검 화면 */
          { const rr = rows.filter(r => r.risk); if (rr.length) { r0.value.risk = { level: rr.some(r => r.risk.level === 'over') ? 'over' : 'high', say: `후보 중 ${rr.slice(0, 4).map(r => `${r.apt}(전세가율 ${r.risk.ratio}%)`).join('·')}${rr.length > 4 ? ` 등 ${rr.length}곳` : ''}은 전세가가 매매가에 가깝거나 넘어 집값이 조금만 내려도 보증금을 돌려주기 어려울 수 있어요 — 깡통전세 위험 신호예요`, use: rr[0].risk.use };
            r0.links = [rr[0].risk.link]; if (r0.tbl) r0.tbl.rows = r0.tbl.rows.map((x, i) => rows[i] && rows[i].risk ? [x[0], x[1], x[2], `${x[3]} (깡통전세 위험)`].concat(x.slice(4)) : x); } }
          used0.closing_costs = (used0.closing_costs || 0);   // 묶음 계산은 한 번으로 셈
          used.push({ tool: name, args: { all: 'y', own: args.own }, r: r0 }); return r0;
        }
        /* 빠진 입력이 하나뿐일 때 경우별 결과는 도구가 직접(12/26 구조 정리 — v2 코드가 같은 도구를 여러 번 돌리던 것을 도구 안 cases 로): 부대비용 집 수(own) */
        if (name === 'closing_costs' && args.side !== 'sell' && args.own == null && +args.price > 0 && !rough && T.TOOLS[name].cases) {
          const r0 = await T.TOOLS[name].cases(args, CX(name), null); if (r0) { used.push({ tool: name, args, r: r0 }); return r0; } }
        const c = contract(name, args);
        if (c) {
          /* 경우별 계산(ChatGPT·대표 원칙 — 한 가지 가정으로 결론 내지 않고 되묻되 쓸모 있는 답을 먼저): 취득세에서 빠진 것이 집 수뿐이면 1·2·3주택을 모두 계산해 표 재료로 함께 */
          /* 양도세 매도가별 시나리오(전국 대화 시험 N-5#2 '계획관리지역 땅 2억, 5년 보유하면 나중에 양도세 얼마?' — '같은 값에 팔면 0원'으로만 답하던 것): 산 값은 있고 팔 값만 모르면
             팔 값 1.2배·1.5배·2배를 같은 도구로 계산해 표 재료로(산 날을 말하지 않았어도 'N년 보유'라고 했으면 오늘에서 N년 전으로) — 한 값으로 결론 내지 않고 예상 매도가를 물음 */
          /* 경우별 계산은 도구 안(cases — 양도세 매도가별·취득세 집 수별): 한 가지 가정으로 결론 내지 않고 되묻되 쓸모 있는 답을 먼저 */
          if (T.TOOLS[name].cases) { try { const v = await T.TOOLS[name].cases(args, CX(name), c); if (v) Object.assign(c, v); } catch (e) {} }
          if (reads.length && c.value && c.value.cases) c.read_as = reads;
          used.push({ tool: name, args, r: c }); return c;
        }
        /* 기간을 고친 뒤 이번 턴에 이미 받은 조회와 똑같아졌으면 다시 부르지 않음(앞 결과로 답) */
        const moNote = uSents.fixedMo && uSents.fixedMo.get(args), perTool = name === 'area_trades' || name === 'trade_volume';
        if (perTool && used.some(u => u.tool === name && u.r && u.r.ok && stable(u.args) === stable(args))) return { ok: true, dup: 1, value: { msg: `${moNote ? moNote + '. ' : ''}이번 질문에서 이 도구를 같은 조건으로 이미 불렀어요 — 다시 부르지 말고 앞 결과(같은 값)로 바로 답하세요` } };
        let r; try { r = await T.run({ id: 'v2', tool: name, args: args || {} }, EV); } catch (e) { r = { ok: false, why: 'fail' }; }
        /* 계산 카드(문장으로 묻는 계산기)는 금액마다 칸이 없어 대출 계산에 쓰지 않음('대출 3억'을 집값 3억으로 읽어 한도 카드를 붙이던 것) */
        if (LEAN0 && name === 'calc_card' && r && r.value) { const DS = root.JDJ_DSCOPE || (typeof require === 'function' ? (() => { try { return require('./asst-deal-scope.js'); } catch (e) { return null; } })() : null); if (DS && DS.HOUSE_LOAN_SC && (DS.HOUSE_LOAN_SC[r.value.calc] || /^원리금균등 = 원금/.test(String(r.value.ex || '')))) r = { ok: false, why: 'use_tool', value: { msg: '이 계산기는 금액이 집값인지 대출인지 나눠 받지 못해 대출 계산에 쓰지 않아요 — 월 상환액은 loan_payment, 집값으로 한도는 loan_limit, 상가·땅은 comm_loan, 소득으로 살 수 있는 집값은 afford 로 부르세요' } }; }
        /* 금리가 오르면 얼마나 느는지: 같은 조건에서 1%p 올린 값을 함께(되묻거나 지금 금리 값만 답하던 것) */
        if (LEAN0 && name === 'loan_payment' && r && r.ok && r.value && +r.value.rate_pct > 0 && +r.value.month > 0) { const q2 = await T.run({ id: 'v2up', tool: name, args: Object.assign({}, args, { rate: Math.round((+r.value.rate_pct + 1) * 100) / 100 }) }, EV).catch(() => null), m2 = q2 && q2.ok && q2.value ? +q2.value.month : 0; if (m2 > 0) r = Object.assign({}, r, { value: Object.assign({}, r.value, { rate_up: `금리가 1%p 올라 연 ${Math.round((+r.value.rate_pct + 1) * 100) / 100}%가 되면 ${r.value.type === 'pr' ? '첫 달 납입이' : r.value.type === 'bl' ? '매달 이자가' : '매달 내는 돈이'} ${won0(Math.round(+r.value.month))}에서 ${won0(Math.round(m2))}으로 약 ${won0(Math.round(m2 - r.value.month))} 늘어요` }) }); }
        if (roleNotes.length && r && r.ok) r = Object.assign({}, r, { assume: roleNotes.concat((r.assume || []).filter(x => !(roleNotes.some(n => /이미 있는 대출/.test(n)) && x === '다른 대출은 없다고 봤어요'))) });
        if (reads.length && r && (r.ok || (r.value && r.value.cases))) r = Object.assign({}, r, { read_as: reads });
        /* 도구가 그 동에 거래가 없어 시·군·구로 넓힌 값(표 이름에 그 동이 없음)도 프로그램이 밝힘 */
        if (LEAN0 && r && r.ok && typeof args.dong === 'string' && /^[가-힣0-9]+(동|읍|면|가|리)$/.test(args.dong) && !scopeShow) { const c0 = ((r.tradeTables || []).find(g => g && Array.isArray(g.months)) || {}).cap; if (c0 && String(c0).indexOf(args.dong.replace(/동$/, '')) < 0) scopeShow = `${args.dong}에서는 이 조건의 신고를 찾지 못해 ${String(c0).split(' · ')[0]} 전체 값을 보여 드려요.`; }
        if (scopeShow && r && r.ok) r = Object.assign({}, r, { scope_show: scopeShow });
        r = withLook(name, r);
        if (scopeNote && r && r.ok && r.value && typeof r.value === 'object' && !Array.isArray(r.value)) r = Object.assign({}, r, { value: Object.assign({ scope_note: scopeNote }, r.value) });
        /* 적용한 기간(고쳐 불렀으면 그 사실도) */
        if (perTool && APER && r && r.ok && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && args.months != null) r = Object.assign({}, r, { value: Object.assign({}, r.value, { period_applied: APER.label(+args.months) }, moNote ? { period_note: moNote } : {}) });
        if (AREQ && r && typeof r === 'object') { r = Object.assign({}, r, r.value && typeof r.value === 'object' && !Array.isArray(r.value) ? { value: Object.assign({}, r.value, areaNote ? { area_note: areaNote } : {}) } : {}); AREQ.meta(name, args, r); }   // 결과의 자료 종류·면적 표시
        /* 도구 실패 뒤 답 피하기(8회차 qb05-4·5 — 계산 카드 nomatch 뒤 '자료가 확인되지 않아 계산하지 않았어요'만): 실패해도 직전 답의 집예보 자료(ctx)에 쓸 숫자가 있으면 그 값(기간·출처와 함께)으로 답하게 — 모든 도구 공통 */
        /* 단독·다가구·빌라·오피스텔 수익률 질문을 계산 카드·순위로만 답하던 것(8회차 qb05-3~5 LOCAL — '월세 수익 실제 자료'·'연 수익률 계산식'·'결과 다시'에 region_lease 를 한 번도 부르지 않아
           '계산할 수 없어요'): 수익률을 물었는데 이번 턴에 region_lease 가 없으면 화면이 대화 지역·종류로 region_lease 를 한 번 불러 그 줄(월세 가운데값·건물 총수익률)을 함께 줌 */
        if (!LEAN0 && r && name !== 'region_lease' && /^(calc_card|nonres_rank|public_stats|comm_market|area_trades|consult_topic|rule_info|calc_yield|oneroom_rent)$/.test(name) && YQ.test(uSents.slice(0, 3).join(' ')) && !used.some(u => u.tool === 'region_lease') && !(name === 'calc_card' && r.ok && !/(계산식|공식|식만|식\s*(을|좀)?\s*(알려|설명)|어떻게\s*계산)/.test(String(t || '')))) {   // 계산식 질문은 계산 카드가 식을 내도 지역 수익률을 함께(qb05-4 — 숫자 예시 보장)   // 상담 안내(consult_topic) 경로도(8회차 LOCAL qb05-5 — consult_topic 두 번으로 숫자 없이 끝남)
          const kH = (typesIn(uSents.join(' '), '') || []).find(k => /^(house|villa|offi)$/.test(k)), rg2 = typeof args.region === 'string' && args.region ? args.region : talkRegion;
          if (kH && rg2) { const dg = typeof args.dong === 'string' && args.dong ? args.dong : ((/"dong":"([^"]{2,12})"/.exec(String(ctx || '').replace(/\\"/g, '"')) || [])[1] || '');
            let y = null; try { y = await T.run({ id: 'v2yld', tool: 'region_lease', args: Object.assign({ kind: kH, region: rg2 }, dg ? { dong: dg } : {}) }, EV); } catch (e) { y = null; }
            if (y && y.ok && y.value) { used.push({ tool: 'region_lease', args: Object.assign({ kind: kH, region: rg2 }, dg ? { dong: dg } : {}), r: y, auto: 1 });
              const yr = { head: y.value.head, rows: Array.isArray(y.value.rows) ? y.value.rows.slice(0, 8) : undefined, asOf: y.asOf, use: '수익률 질문이에요 — 이 지역·종류 실거래로 낸 월세 가운데값·건물 총수익률(도구 값 그대로)로 답하고, 계산식을 물었으면 식 + 이 값을 넣은 예시 한 줄(매입가는 사용자가 말한 값). 개별 건물 실제 임대료가 아니라 지역 가운데값이라고 밝히기' };
              /* 계산 카드가 인자 실패·못 냄이면 실패 결과 대신 수익률 자료를 성공 결과로(9회차 qb05-5 — 실패 결과에 붙인 yield_ref 를 AI 가 보지 않고 calc_card 를 3번 다시 부른 뒤 '확인할 수 없어요') */
              /* 계산 카드 실패는 실패로 두고(개별 건물 값은 확인 못 함 — 독립 QA #902 8135578041), 지역 수익률은 따로(yield_ref) · 다시 부르지 말라는 안내만 */
              r = Object.assign({}, r, { value: Object.assign({}, r.value || {}, { yield_ref: yr }, name === 'calc_card' ? { msg: '계산 카드는 이 질문을 계산하지 못했어요 — calc_card 를 다시 부르지 마세요. 사용자가 특정 건물의 실제 값을 물었으면 개별 건물 값은 확인하지 못했다고 그대로 밝히고, 지역 수익률(yield_ref)은 "지역 가운데값(개별 건물 아님)"으로 따로만 말하세요. 지역·종류의 수익률을 물었으면 yield_ref(도구 값 그대로, 기간·건수와 함께)를 첫 문단 숫자로 답하고 "지역 가운데값이라 개별 건물 수익률은 아니에요"라고 밝히세요. 사용자가 섞지 말라고 한 종류의 자료는 부르지 마세요' } : {}) }); } } }
        if (r && !r.ok && r.why === 'use_tool' && ctx) { const ro = reorder(t, ctx); if (ro) r = Object.assign({}, r, { value: Object.assign({}, r.value || {}, ro) }); }
        /* 계산 도구가 답을 못 냈을 때(10회차 qb05-5·qb17-3 — '계산할 수 없어요'만): 직전 조회 조건을 참고로 알려 줌(다시 부를지는 AI 가 판단). 자료 조회(PREV_T)가 실패한 것이면 그 실패가 답이라 알려 주지 않음 */
        if (r && !r.ok && /^(nomatch|nodata|notfound|fail|error|empty|timeout|args)$/.test(String(r.why || '')) && ctx && PREV.length && !PREV_T.test(name)) {
          const pq = prevQuery(); if (pq) uSents.offered = 1; if (pq) r = Object.assign({}, r, { value: Object.assign({}, r.value || {}, { prev_query: pq }) }); }
        if (r && !r.ok && /^(nomatch|nodata|notfound|fail|error|empty|timeout)$/.test(String(r.why || '')) && ctx && /\d/.test(String(ctx)))
          r = Object.assign({}, r, { value: Object.assign({}, r.value || {}, reorder(t, ctx) || {}, { fallback: '이 도구는 답을 못 냈어요. 조건(지역·종류·거래·기간·면적·금액)이 지금 질문과 모두 같을 때만 — 하나라도 바뀌었거나 다른 계산이면 앞 자료를 쓰지 말고 확인하지 못했다고 밝히세요. 같으면 <직전 답의 집예보 자료>에 이 질문에 쓸 숫자(가운데값·수익률·건수 등)가 있으면 그 값을 기간·출처와 함께 그대로 써서 답하세요(계산식 질문이면 식 + 그 숫자를 넣은 예시 한 줄). 같은 도구를 같은 인자로 다시 부르지 말고, "확인되지 않았어요"로만 끝내지 마세요' }) });
        /* 계산기 나눗셈이 사용자가 말하지 않은 '3.3㎡당 값'으로 나눈 경우(7회차 qb09-2 '연면적 3.3㎡당 기준' — '12억 원 ÷ 3.3㎡당 6억 7,000만 원 = 1.8평'): 쓰지 않고 순위 결과의 연면적 3.3㎡당 값을 쓰게 */
        if (name === 'calc_card' && r && r.ok && r.value && r.value.calc === 'math' && /÷\s*3\.3㎡당/.test(String(r.value.head || '')) && !/(3\.3\s*㎡\s*당|평당)\s*[\d일이삼사오육칠팔구십백천만억]/.test(uSents.join(' ')))
          r = { ok: false, why: 'use_tool', value: { msg: '계산기가 3.3㎡당 값을 잘못 잡았어요(사용자가 말한 3.3㎡당 값이 없음). 통건물·상가 3.3㎡당은 nonres_rank 결과 줄의 대지·연면적 3.3㎡당 값을 그대로 쓰고, 직접 나누지 마세요' } };
        /* 매물 가격 판단 공통(4회차 s001·s083·s120 — 단독·통건물 종류는 why:args, 빌라·아파트는 건물·단지를 몰라 notfound·need 로 끝나 '판단할 수 없어요'만): 건물을 특정하지 못하면
           같은 시·군·구(동)·같은 종류 실거래(area_trades — 기간 공통 규칙·검색 화면과 같은 계산)의 가운데값과 견줌. 차이 %는 그 묶음 값과 사용자 금액으로만 */
        /* 1/1 (#1022 ChatGPT): 건물은 찾았고 면적만 모르는 경우(need area + bldg)는 지역 가운데값으로 바꾸지 않고 그대로 — AI 가 면적부터 물어요 */
        const needArea = r && !r.ok && r.why === 'need' && Array.isArray(r.need) && r.need.indexOf('area') >= 0 && r.value && r.value.bldg;
        if (name === 'price_check' && r && !r.ok && !needArea && /^(args|notfound|need|nomatch|nodata)$/.test(String(r.why || '')) && typeof args.region === 'string' && +args.price > 0 && !(args.danji && typeof args.danji === 'object')) {
          const KM = { apt: 'apt', villa: 'villa', offi: 'offi', house: 'house', dandok: 'house', comm: 'shop', shop: 'shop', building: 'building', bldg: 'building', factory: 'factory', land: 'land' }, ak = String(args.kind || '') === 'comm' && args.ctype === 'bldg' ? 'building' : (KM[String(args.kind || 'apt')] || '');   // 상가 kind 라도 ctype bldg(통건물)면 통건물 표로(6회차 l001-1 — 강남구 통건물 25억에 구분상가 표)
          let r2 = null; if (ak) { try { r2 = await T.run({ id: 'v2pc', tool: 'area_trades', args: Object.assign({ kind: ak, deal: 'sale', region: args.region }, args.dong && args.dong !== args.region ? { dong: args.dong } : {}) }, EV); } catch (e) { r2 = null; } }
          const G0t = r2 && r2.ok && Array.isArray(r2.tradeTables) ? r2.tradeTables : [], tb = G0t.find(g => g && g.sum), st = G0t.find(g => g && Array.isArray(g.months));
          if (tb && tb.sum && (tb.sum.med > 0 || tb.sum.umed > 0)) {
            const S0 = tb.sum, pr = +args.price, ar = +args.area > 0 ? +args.area : 0, useU = ar > 0 && S0.umed > 0, mine = useU ? Math.round(pr * ((root.JDJ_REP && root.JDJ_REP.PY) || 400 / 121) / ar) : pr, med = useU ? Math.round(S0.umed) : Math.round(S0.med);
            const pct = med > 0 ? Math.round((mine / med - 1) * 1000) / 10 : null, word = pct == null ? '' : pct >= 5 ? '높아요' : pct <= -5 ? '낮아요' : '비슷해요';
            const per = r2.asOf || (st && st.rows && st.rows[0] ? String(st.rows[0][0]).replace(/\n/, ' ') : '');
            const basisK = useU ? (st && st.head && st.head[3] ? String(st.head[3]).replace(/\s*중간값.*$/, '') : '3.3㎡당') : '거래가';
            const where = `${args.region}${args.dong && args.dong !== args.region ? ' ' + args.dong : ''}`;
            r = { ok: true, tool: 'price_check', value: { fallback: 'area', kind: ak, price: pr, area: ar || undefined, cmp: { basis: basisK, mine, med, n: S0.mn || S0.n, diff_pct: pct, diff_amt: med > 0 ? Math.abs(mine - med) : null, word, period: per },
                head: `이 매물 ${won0(pr)}${ar ? `(${ar}㎡ → 3.3㎡당 ${won0(mine)})` : ''}은 ${where} 같은 종류 ${per} ${basisK} 가운데값 ${won0(med)}(${S0.mn || S0.n}건)보다 ${pct == null ? '' : `${Math.abs(pct)}% ${pct >= 0 ? '높' : '낮'}아 `}${word === '비슷해요' ? '비슷한 수준이에요' : word === '높아요' ? '높은 편이에요' : '낮은 편이에요'}`,
                note: '건물·단지를 특정하지 못해 같은 시·군·구(동)·같은 종류 거래의 가운데값과 견준 값이에요(참고 의견) — 면적·층·연식 차이가 커서 건물 이름·지번·면적을 알려 주면 그 건물 거래로 다시 봐요. head 를 첫 문장에 쓰고 기간·건수를 함께 밝히세요. 첫 문단에 그 지역 대표값(기간표 맨 위 줄의 거래가 가운데값·건수·기간)도 함께 쓰고, 매물 값은 "이 매물 3.3㎡당"(매물 가격 ÷ 면적) 묶음, 가운데값은 "비교 기준" 묶음으로 — 둘을 바꿔 쓰지 마세요',
                rows: r2.value && r2.value.rows }, tradeTables: r2.tradeTables, asOf: r2.asOf, basis: (r2.basis || []).concat(['매물 가격 판단: 같은 지역·같은 종류 실거래 가운데값 비교(건물 특정 못 함)']), src: r2.src };
          } }
        if (r && (name === 'danji_find' || name === 'budget_search')) djPut(r);   // ⑤ 이 대화에서 찾은 단지
        if (name === 'budget_search' && r && r.ok) candPut([{ tool: name, r }]);   // 같은 턴의 '후보 전부 계산'도 방금 찾은 후보로
        /* 목적별 지표(대표 12/26 공통 규칙 4 — 판정은 여기 한 곳): 투자 질문 후보 찾기에는 주택 수 가정·다주택 조건·투자 지표 안내를, 실거주 질문에는 대출·월 상환 안내를 도구 결과에 붙여 AI 가 같은 방식으로 답하게 */
        /* 순위·목록 답 첫 문단에 핵심 숫자(대표 12/27 개발 순서 1 · P0 qa0106 '다대동 통건물 최근 2년' — 첫 문단이 '아래 10위 거래예요'로 숫자 없이 표만 가리키던 것): 모든 순위 도구 공통 안내.
           숫자는 이 결과(total·rows 첫 줄)에서만 — 규칙이 숫자를 만들지 않음 */
        if (r && r.ok && r.value && /^(region_rank|nonres_rank)$/.test(name) && Array.isArray(r.value.rows) && r.value.rows.length) r.value.lead = `첫 문단(핵심 답)에 이 결과의 숫자를 2개 이상 넣으세요 — 이 기간·범위 전체 거래 수${+r.value.total > 0 ? `(total ${+r.value.total}건)` : ''}와 1위의 금액·계약일(rows 첫 줄 그대로). "아래 표와 같아요"처럼 표만 가리키고 숫자 없이 시작하지 마세요. 기간은 asOf 의 이름·날짜 그대로(달 단위로 바꾸지 않음)`;
        if (r && r.ok && r.value && name === 'area_trades' && Array.isArray(r.value.rows) && r.value.rows.length) r.value.lead = `첫 문단(핵심 답)에 맨 위 기간 줄의 숫자(거래 수·거래가 가운데값 — 기간 이름·날짜와 함께)를 넣으세요. 0건이면 "이 기간 ○○ 거래는 0건"이라고 숫자로 밝히고 대신 볼 자료를 말하세요. "확인되지 않아요·제시할 수 없어요"로 시작하지 마세요`;
        /* 한계 한 줄·첫 문단 숫자(4회차 대화 품질 '한계' 28턴 중 거래량·시세 통계 12 · '첫 문단 결론 숫자' 분양 소식 3): 통계형 결과에 답 끝 한계 문장, 분양 소식에 첫 문단 건수 안내 */
        if (r && r.ok && r.value && /^(trade_volume|market_lookup|public_stats|region_stats|region_lease)$/.test(name) && !r.value.limit_say) r.value.limit_say = '답 끝에 한계를 한 줄로(예: "다만 신고가 늦게 들어오는 최근 달은 건수가 늘 수 있고, 거래 건수·가운데값은 지역 전체 신고 거래 기준이라 개별 집값 오르내림과는 달라요")';
        if (r && r.ok && r.value && name === 'supply_info' && !r.value.lead) r.value.lead = '첫 문단에 이 결과의 숫자(분양·청약 공고 건수, 입주 예정 세대 수 — 없으면 "0건"이라고)를 넣고, 없으면 대신 볼 자료(가까운 지역·다른 종류)를 말하세요';
        /* 거래량 질문(4회차 s020·s053·s061·s102 — '요즘 거래량'에 신고 끝난 한 달(10월 321건)만 말해 기간 공통 규칙의 최근 3개월 건수가 없던 것): 같은 지역·종류의
           최근 3개월(5건 미만이면 1년, 시·군·구 마지막 계약일 기준 실제 날짜) 거래 수를 함께 붙임 — 첫 문장은 이 건수, 1년 전 비교는 신고 끝난 달 값으로(이름을 붙여 따로) */
        if (r && r.ok && r.value && name === 'trade_volume' && typeof args.region === 'string' && (args.months == null || !PERIOD_SAID.test(String(t || '')))) {
          const VK = { apt: 'apt', villa: 'villa', offi: 'offi', house: 'house', shop: 'shop', comm: 'shop', building: 'building', land: 'land', factory: 'factory' }, kk = VK[String(args.kind || 'apt')];
          if (kk) { let r3 = null; try { r3 = await T.run({ id: 'v2vol', tool: 'area_trades', args: Object.assign({ kind: kk, deal: 'sale', region: args.region }, typeof args.dong === 'string' && args.dong ? { dong: args.dong } : {}) }, EV); } catch (e) { r3 = null; }
            const st = r3 && r3.ok && Array.isArray(r3.tradeTables) ? r3.tradeTables.find(g => g && Array.isArray(g.months)) : null, row = st && st.rows && st.rows[0];
            if (row) r.value.recent_n = { line: `${st.cap} — ${row.map(x => String(x).replace(/\n/g, ' ')).join(' · ')}`, asOf: r3.asOf || '', use: '첫 문장에 이 줄의 기간(실제 날짜)·거래 수를 쓰고, 1년 전 비교(now·yago·pct)는 "신고가 끝난 ○월 기준"이라고 이름을 붙여 따로 말하세요(두 숫자를 한 기간처럼 잇지 않기)' }; } }
        /* 목록의 '가장 ○○'은 화면이 표 전체로 셈(7회차 qa0402-1 — '(1366-4)가 전용면적이 가장 넓다'고 했지만 표에는 1366-2 공동주택 63.6㎡가 더 넓음: 도구 fit 줄은 계약 적은 후보를 빼고 고른 것):
           후보 목록(items) 결과에 표 전체 기준 가장 넓은·좁은·싼·비싼·월세 낮은·계약 많은 후보를 값 그대로 붙임(계약 1건 후보면 그렇다고). 모든 목록 도구 공통 */
        if (r && r.ok && r.value && Array.isArray(r.value.items) && r.value.items.length >= 2) { const its = r.value.items.filter(x => x && (x.apt || x.name)), nm = x => `표 ${its.indexOf(x) + 1}번째 ${SAFE(String(x.apt || x.name || '').trim())}`, thin = x => x.thin || (+x.n12 === 1) ? ' — 계약 1건이라 참고용' : '';
          const ext = (k, low, lab, f) => { const L = its.filter(x => Number.isFinite(+x[k]) && +x[k] > 0); if (L.length < 2) return null; const b = L.reduce((a, x) => (low ? +x[k] < +a[k] : +x[k] > +a[k]) ? x : a), ties = L.filter(x => +x[k] === +b[k]).length; return `${lab}: ${ties > 1 ? `${ties}곳 같음(${L.filter(x => +x[k] === +b[k]).map(nm).join('·')})` : nm(b)} ${f(+b[k])}${ties > 1 ? '' : thin(b)}`; };
          const wk = v => won0(v), mo = v => `월 ${v.toLocaleString('ko-KR')}만 원`, ar = v => `전용 ${v}㎡`;
          const xs = [ext('area', 0, '가장 넓은 곳', ar), ext('area', 1, '가장 좁은 곳', ar), its.some(x => +x.rent > 0) ? ext('rent', 1, '월세가 가장 낮은 곳', mo) : null, its.some(x => +x.rent > 0) ? ext('dep', 1, '보증금이 가장 낮은 곳', wk) : ext('price', 1, '금액이 가장 낮은 곳', wk), its.some(x => +x.rent > 0) ? null : ext('price', 0, '금액이 가장 높은 곳', wk), ext('n12', 0, '계약이 가장 많은 곳', v => `${v}건`)].filter(Boolean);
          if (xs.length) r.value.extremes = { list: xs, use: "'가장 넓은·싼·많은' 같은 비교는 이 값 그대로 쓰세요(표 전체 기준 — fit 줄의 추천 이유와 다를 수 있음). 직접 비교·정렬하지 마세요" }; }
        /* 열린 질문 답 모양(4회차 열린 질문 24턴 대화 품질 통과 0 — 표만 붙이고 후보별 이유·1위 심층·목적별 정리가 빠짐): 순위·후보 결과에 이번 후보 이름을 넣은 답 모양을 붙임.
           모든 유형 공통(일반 AI 답처럼 이유·심층·목적별 — 숫자는 이 결과 값만) */
        if (r && r.ok && r.value && /^(budget_search|nonres_rank|region_rank)$/.test(name) && OPEN_Q.test(String(t || ''))) {
          const v0 = r.value, nm = x => String((x && (x.apt || x.name)) || '').trim();
          let names = Array.isArray(v0.items) ? v0.items.map(nm).filter(Boolean) : [];
          if (!names.length && Array.isArray(v0.rows)) names = v0.rows.map(l => String(l).replace(/^\s*\d+\.\s*/, '').split(/\s+—\s+/)[0].trim()).filter(Boolean);
          names = names.filter((x, i) => names.indexOf(x) === i).slice(0, 3);
          if (names.length >= 2) { const nonhouse = /^(shop|building|land|factory|comm)$/.test(String(args.kind || ''));
            /* 기준을 말하지 않은 열린 질문(8회차 g01-1 '서울 중구 꼬마빌딩 순위 알려줘' — '탐색 범위는 …'만 쓰고 기본값이라는 말·다른 기준 제안이 없던 것): 기본으로 잡은 기준임을 첫 문장에 */
            const critSaid = /(\d\s*(억|천만|만\s*원)|억\s*(이하|이상|미만|대)|기준|순으로|싼\s*순|비싼\s*순|수익|역\s*(근처|가까)|신축|학군|넓은|실거주)/.test(uSents.join(' '));
            v0.answer_plan = `답 모양(빠뜨리지 말 것): ① 첫 문단 — ${critSaid ? '' : "가격대·순위 기준을 말씀하지 않으셨으니 첫 문장에 '가격대·기준을 따로 말씀하지 않으셔서 기본으로 (이 결과의 범위·정렬) 기준으로 골랐어요'처럼 기본값임을 밝히고, "}고른 기준(가격대·정렬·범위)을 밝히고 핵심 숫자(후보 수·1위 값, 있으면 region_rep 지역 대표값과 비교) ② 표 ③ 후보별 이유 — ${names.map(x => `'${SAFE(x)}'`).join('·')} 각각 한 줄, 이 결과의 값 2개 이상(가격·면적·준공·역 거리·거래 수·전세가율 중) ④ **1위 자세히** 소제목 — '${SAFE(names[0])}'를 근거 두 가지 이상으로 ⑤ **목적별로 보면** 소제목 — ${nonhouse ? "'임대수익이 목적이라면 …' / '시세차익·개발이 목적이라면 …'" : "'실거주라면 …' / '투자라면 …'"} 두 줄 이상 ⑥ 한계(실거래·매물 아님 등) ⑦ 다른 기준 2~3개 제안(질문 꼴)`; } }
        /* 투자·추천 질문의 지역 대표값(4회차 s022·s100·s141·r3-2 — 후보 목록만 보이고 그 지역 매매 가운데값이 없어 '이 값이 싼지·비싼지' 기준이 없던 것 · 열린 질문 대화 품질 DQ1 기준):
           후보를 찾은 같은 지역·같은 종류 실거래 대표값(area_trades 맨 위 기간 줄 — 기간 공통 규칙)을 결과에 붙여 첫 문단 기준으로 쓰게. 화면 자료만(추가 AI 호출 없음) */
        /* '○○구 아파트 시세 어때?'를 흐름(price_trend)으로 답할 때도 그 지역 대표값(기간·건수)을 첫 문단 기준으로(7회차 c0-1 — 기간 가운데값·건수·기준 날짜가 없던 답) */
        const trendSise = !LEAN && name === 'price_trend' && /(시세|얼마|가격)/.test(String(t || '')) && !/(오르|내리|떨어|흐름|상승|하락|전망)/.test(String(t || ''));
        if (r && r.ok && r.value && (trendSise || (/^(budget_search|nonres_rank)$/.test(name) && (purposeOf(uSents) === 'invest' || /(추천|어디|괜찮|좋을까|살\s*만|투자|골라)/.test(String(t || ''))))) && typeof args.region === 'string') {
          const RK = { apt: 'apt', villa: 'villa', offi: 'offi', house: 'house', shop: 'shop', building: 'building', land: 'land', factory: 'factory' }, kk = trendSise ? 'apt' : name === 'budget_search' ? (String(args.deal || 'sale') === 'sale' ? RK[String(args.kind || 'apt')] : '') : RK[String(args.kind || '')];
          if (kk) { let r3 = null; try { r3 = await T.run({ id: 'v2rep', tool: 'area_trades', args: Object.assign({ kind: kk, deal: 'sale', region: args.region }, typeof args.dong === 'string' && args.dong ? { dong: args.dong } : {}) }, EV); } catch (e) { r3 = null; }
            const st = r3 && r3.ok && Array.isArray(r3.tradeTables) ? r3.tradeTables.find(g => g && Array.isArray(g.months)) : null, row = st && st.rows && st.rows[0];
            if (row) { r.value.region_rep = { line: `${st.cap} — ${row.map(x => String(x).replace(/\n/g, ' ')).join(' · ')}`, head: st.head, asOf: r3.asOf || '', use: trendSise ? '시세 질문이에요 — 답 첫 문장은 이 지역 대표값(facts 의 \'지역 대표값\' 묶음 — 거래가 가운데값·거래 수·실제 날짜 기간)으로 시작하고, 흐름(오름·내림 %)은 그다음 문장에' : '이 지역·종류 대표값(맨 위 기간 줄 — 기간·건수와 함께)을 첫 문단에 기준으로 밝히고, 후보 값이 그보다 높은지·낮은지 비교해 말하세요(숫자는 이 줄 그대로)' };
              /* 대표값을 사실 묶음으로도(8회차 c0-1 — '노원구 아파트 시세 어때?'에 region_rep 이 붙었는데 AI 가 흐름 %만 쓰고 기간 가운데값·건수·기준 날짜를 빠뜨림): 맨 위 기간 줄의 묶음만 */
              const AF0 = root.JDJ_FACTS || (typeof require === 'function' ? (() => { try { return require('./asst-facts.js'); } catch (e) { return null; } })() : null);
              if (AF0 && AF0.factsOf) { const lab0 = String(row[0] || '').split('\n')[0].trim(), fs0 = AF0.factsOf('area_trades', { ok: true, tradeTables: [Object.assign({}, st, { rows: [row] })] }).filter(f => f.t.indexOf(lab0) === 0).slice(0, 4);
                if (fs0.length) r.value.region_rep.facts = fs0.map(f => Object.assign({}, f, { t: '지역 대표값 ' + f.t })); } } } }
        if (r && r.ok && r.value && /^(budget_search|region_rank|nonres_rank)$/.test(name)) { const pu = purposeOf(uSents);
          if (pu === 'invest') r.value.purpose_note = '투자 질문이에요 — 답에 ① 주택 수 가정(말하지 않았으면 "지금 집이 없다고 보면"처럼 밝히고, 다주택이면 대출 한도·취득세·양도세 조건이 달라진다고 한 줄) ② 후보별 필요한 현금(매매 − 같은 평형 신규 전세)·전세가율·(있으면) 월세 수익률을 도구 값 그대로 붙이세요';
          else if (pu === 'live') r.value.purpose_note = '실거주 질문이에요 — 대출 한도·월 상환액이 궁금할 수 있으니 소득을 말했으면 loan_limit 로, 말하지 않았으면 다음 질문으로 제안하세요'; }
        /* 사용자가 매매가·전세보증금을 함께 말한 위험 질문(P0 x06-1 고정 회귀 '주안동 빌라 매매 2억 전세 1억 9천이면 위험해?' — 6회차 AI 가 지역 통계만 보고 95% 계산을 빠뜨림):
           지역 전세가율 도구 결과에 그 집의 전세가율(보증금 ÷ 매매가, lease_calc jeonse_safety 와 같은 계산)을 붙여 첫 문장에 쓰게 */
        if (r && r.ok && r.value && /^(region_lease|villa_gap|recent_trades|area_trades)$/.test(name) && /(위험|안전|깡통|괜찮|떼일|돌려받)/.test(String(t || '')) && !used.some(u => u.tool === 'lease_calc')) { const G0m = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
          if (G0m && G0m.moneys) {
          const fx0 = G0m.spokenFix ? G0m.spokenFix(String(t)).text : String(t), ms = G0m.moneys(fx0), sale = ms.find(m => /(매매|매매가|시세|집값)\s*(?:가|는|은)?\s*$/.test(fx0.slice(Math.max(0, m.i - 8), m.i))), dep = ms.find(m => /(전세|보증금)\s*(?:가|는|은)?\s*$/.test(fx0.slice(Math.max(0, m.i - 8), m.i)));
          if (sale && dep && +sale.v > 0 && +dep.v > 0) { const HT = { villa: 'villa', offi: 'offi', house: 'house', apt: 'apt' }[String(args.kind || (name === 'villa_gap' ? 'villa' : 'apt'))] || 'villa';
            let x = null; try { x = await T.run({ id: 'v2js', tool: 'lease_calc', args: { calc: 'jeonse_safety', htype: HT, dep: +dep.v, kb: +sale.v, region: String(args.region || ''), senior: 0 } }, EV); } catch (e) { x = null; }
            const pct = Math.round(+dep.v / +sale.v * 1000) / 10;
            r.value.user_case = { sale: +sale.v, dep: +dep.v, ratio_pct: pct, say: `말씀하신 매매가 ${sale.s} · 전세보증금 ${dep.s} → 전세가율 ${pct}%${pct >= 90 ? ' — 위험 신호(90% 이상)' : pct >= 80 ? ' — 주의(80% 이상)' : ''}`, use: '그 집 전세가율(user_case.say)을 답 첫 문장에 그대로 쓰고, 지역 통계는 비교 기준으로만', safety: x && x.ok ? x.value : undefined };
            if (x) used.push({ tool: 'lease_calc', args: { calc: 'jeonse_safety', dep: +dep.v, kb: +sale.v }, r: x }); } } }
        /* 순위 결과를 다른 기준으로 다시 부른 경우도(8회차 LOCAL qb09-2 — '연면적 3.3㎡당 기준'에 nonres_rank(pp, 대지 기준 정렬)를 다시 불러 '연면적 가장 높은 1,113만 원'(실제 1,377만 원)): 이 결과 줄을 물은 기준으로 정렬해 붙임 */
        if (r && r.ok && r.value && /^(nonres_rank|region_rank)$/.test(name) && Array.isArray(r.value.rows) && uSents.length > 1) { const ro = reorder(t, '줄(도구 값): ' + r.value.rows.map(l => String(l).replace(/\n/g, ' ')).join(' | ')); if (ro) r.value.reorder = ro.reorder; }
        { const TB = ATB(), nt = TB && r && r.ok ? TB.noteOf(name, args, used) : ''; if (nt) r = Object.assign({}, r, { value: Object.assign({}, r.value || {}, { kinds_note: nt }) }); }   // 다른 종류를 이미 조회했으면 나눠 말하라고 알림(호출은 막지 않음 · 12/28 #919)
        const PX = { tool: name, args, r, home: homeQ, said: String(said0 || ''), wide: /전체 값/.test(scopeShow) && !/포함한/.test(scopeShow) };
        /* 같은 조건으로 두 곳을 받았으면 비교 결론을 계산해 함께 줌 */
        if (LEAN0 && r && r.ok && r.value && typeof r.value === 'object' && !Array.isArray(r.value) && !PX.wide) { const TB = ATB(); try { const p = TB && TB.points([PX], condX)[0], L = p ? TB.compares(PTS().concat([p])).filter(c => c.k !== '거래 수' && c.L.some(z => z.p === p)).slice(0, 4).map(TB.sayCmp) : []; if (L.length) PX.r = r = Object.assign({}, r, { value: Object.assign({ compare: `같은 조건으로 견준 계산값 — 비교 질문이면 이 결론 그대로: ${L.join(' ')}` }, r.value) }); } catch (e) {} }
        used.push(PX); return r;
      };
      /* 같은 턴 같은 호출은 한 번만(대표 12/27 개발 순서 1 · P0 qa1007·x06 — AI 가 같은 도구를 같은 인자로 2~3번 불러 왕복·비용만 늘던 것): 도구 이름 + 인자(키 순서 무관)가 같으면
         앞 결과를 다시 계산하지 않고 '이미 불렀어요 — 앞 결과로 바로 답하세요'만 돌려줌(표·숫자는 첫 결과 그대로 — 결과 목록에도 넣지 않음). 실패(fail·error·timeout)만 다시 해 봄 */
      /* 직전 순위 목록을 다른 기준으로 다시 정렬(8회차 qb09-2 '연면적 3.3㎡당 기준' — 계산 카드 nomatch 뒤 AI 가 직접 정렬하다 575만 원을 '가장 낮은'으로 잘못 말함):
         질문에 기준(연면적·대지·전용 3.3㎡당·거래가)과 직전 답 자료의 순위 줄에 그 값이 있으면 화면이 값 그대로 정렬해 order 로 줌(새 숫자 없음) */
      const YQ = /(수익률|월세\s*수익|임대\s*수익|임대수입|월세\s*수입|연\s*수익)/;
      function reorder(q, cx) { const Q = String(q || ''), m = /(연면적|대지|전용|토지|건물)?\s*3\.3\s*㎡\s*당|평당|거래가|금액|가격/.exec(Q); if (!m || !cx || !/(기준|순|정렬|낮은|높은|싼|비싼|따로)/.test(Q)) return null;
        const seg = (/줄\(도구 값[^)]*\):\s*([^\n]+)/.exec(String(cx)) || [])[1]; if (!seg) return null;
        const lab = /3\.3|평당/.test(m[0]) ? `${m[1] || ''} 3.3㎡당`.trim() : '거래가', toMan = x => { const e = /(\d[\d,]*)\s*억/.exec(x), w = /(?:억\s*)?(\d[\d,]*)\s*만/.exec(x); return (e ? +e[1].replace(/,/g, '') * 1e4 : 0) + (w ? +w[1].replace(/,/g, '') : 0) || null; };
        const rows = seg.split(' | ').map(l => { const no = (/^\s*(\d+)\./.exec(l) || [])[1]; if (!no) return null; let v = null, txt = '';
          if (lab === '거래가') { const k = /—\s*([\d억,\s]+만?\s*원)\s*\(/.exec(l); if (k) { txt = k[1].trim(); v = toMan(txt); } }
          else { const re = new RegExp((m[1] ? m[1] : '') + '\\s*3\\.3㎡당\\s*([\\d억,\\s]+만\\s*원)'), k = re.exec(l); if (k) { txt = k[1].trim(); v = toMan(txt); } }
          return v != null ? { no: +no, v, txt, row: SAFE(l.split(' — ')[0].replace(/^\s*\d+\.\s*/, '')) } : null; }).filter(Boolean);
        if (rows.length < 2) return null; rows.sort((a, b) => a.v - b.v);
        return { reorder: { by: lab, low_to_high: rows.map(x => `${x.no}위 ${x.row} ${lab} ${x.txt}`), lowest: `${rows[0].no}위 ${rows[0].txt}`, highest: `${rows[rows.length - 1].no}위 ${rows[rows.length - 1].txt}`, use: `직전 목록을 ${lab} 낮은 순으로 화면이 정렬한 결과예요 — '가장 낮은·높은'과 순서는 이 값 그대로 쓰고 직접 정렬하지 마세요` } }; }
      const MEMO = new Map(), stable = v => Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}' : JSON.stringify(v);
      const TWIN = new Map();
      const run = async (name, args0) => {
        /* '40평대와 전용 90~125㎡ 비교'를 AI 가 어느 쪽인지 안 적고 부른 것(차례로든 한꺼번에든): 여기서 기준을 정함 — 중복으로 버리거나 양쪽이 같은 전용 결과가 되지 않게(#976) */
        { const Gb = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null), gx = x => { let e = null; try { e = Gb && Gb.extract ? Gb.extract(String(x || ''), { sgg: E.sggList || [], sido: E.sidoList || [] }) : null; } catch (er) { e = null; } return e && e.region ? `${e.region.sido || ''} ${e.region.name}`.trim() : ''; };
          const tw = AREQ && AREQ.pyTwin ? AREQ.pyTwin(name, args0, t, name === 'area_trades' ? placesOf(t, gx) : [], TWIN) : null;
          if (tw && tw.ask) { const ar = { ok: false, why: 'area_need', value: { msg: tw.ask } }; used.push({ tool: name, args: args0, r: ar }); return ar; }
          if (tw) { args0 = Object.assign({}, args0); if (tw.py) args0.pyeong = tw.py; else delete args0.pyeong; } }
        const dk = name + ' ' + stable(args0 || {});
        if (MEMO.has(dk)) { let p0 = null; try { p0 = await MEMO.get(dk); } catch (e) { p0 = null; }
          if (p0 && p0.again) { const P2 = run1(name, args0); MEMO.set(dk, P2); return P2; }   // 종류를 한 번 확인시킨 호출 — 같은 호출을 다시 하면 그대로 실행(#934)
          if (p0 && (p0.ok || !/^(fail|error|timeout|empty)$/.test(String(p0.why || '')))) return { ok: !!p0.ok, dup: 1, why: p0.ok ? undefined : p0.why, value: { msg: '이번 질문에서 이 도구를 같은 조건으로 이미 불렀어요 — 다시 부르지 말고 앞 결과(같은 값)로 바로 답하세요' } }; }
        const P = run1(name, args0); MEMO.set(dk, P); return P;
      };
      let r = null;
      /* 비교 시험용 '도구 없는 같은 모델'(일반 AI 기준답) — 시험 브라우저(jdj_ai_runner)만 noTools 를 켬. 운영 사용자에게는 쓰지 않음 */
      const noTools = !!(o.noTools && o.noTools());
      /* 실패하면 바로 예전 경로로 넘기지 않고(대표 검토 12/25 — 다른 AI 조언 ②): ① 같은 v2 를 짧게 쉬고 한 번 더 ② 다른 모델(luna↔sol)로 v2 ③ 그래도 안 되면 v1.
         다시 해 볼 만한 실패(서버 오류·시간 초과·도구 왕복 초과·빈 답·숫자 검사로 다 빠짐)만 — 한도·예산·꺼짐은 바로 넘김. 시도마다 원인 코드를 trace.v2try 에 */
      /* 숫자 참조 구조 시험 켜기(기본 꺼짐): 주소 ?v2ref=1 · 기기 jdj_v2ref=1 · 만들 때 o.ref */
      /* 사실표 숫자 묶기(메인 12/27): 도구 결과의 facts(F1…)를 자리표시로 쓰게 — 서버 지시문 길이와 배포에 기대지 않도록 요청 자료 맨 앞 한 줄로(끄기 ?v2fact=0 · 기기 jdj_v2fact=0) */
      const FACTON = (() => { try { return !(/[?&]v2fact=0/.test(String(root.location && root.location.search || '')) || (root.localStorage && root.localStorage.getItem('jdj_v2fact') === '0')); } catch (e) { return true; } })() && o.facts !== false;
      const AMT = root.JDJ_AMETA || (typeof require === 'function' ? (() => { try { return require('./asst-meta.js'); } catch (e) { return null; } })() : null);   // 답 끝 기계용 줄
      const FACT_RULE = (FACTON && !noTools ? '<숫자 묶기 — 꼭 지킴> 도구 결과의 facts 는 집예보 사실 묶음이에요(F1, F2… — 값·실제 날짜 기간·건수가 한 묶음). facts 가 붙은 도구 결과의 핵심 숫자(가운데값·거래 수·기간·3.3㎡당·차이)는 직접 쓰지 말고 {{F번호}}(값과 기간·건수를 함께 채움)나 {{F번호.v}}(값만)로 쓰세요 — 그 결과의 facts 에 있는 번호만(facts 가 없는 결과의 숫자는 도구 값 그대로 직접 써요). 예: "광주 서구 빌라 매매 가운데값은 {{F1}}이에요." 한 문장에 서로 다른 묶음 숫자를 섞어 잇지 말고, facts 에 없는 집예보 숫자는 만들지 마세요(일반 지식 숫자·사용자 금액은 그대로).' : '') + (AREQ ? '\n' + AREQ.KIND_RULE : '') + (AMT && !noTools ? '\n' + AMT.HINT : '');
      const REFON = !!o.ref || (() => { try { return /[?&]v2ref=1/.test(String(root.location && root.location.search || '')) || (root.localStorage && root.localStorage.getItem('jdj_v2ref') === '1'); } catch (e) { return false; } })();
      const RETRY_WHY = { fail: 1, timeout: 1, rounds: 1, bad: 1, empty: 1, num: 1, error: 1 }, tries = [];
      let RECALL = '', RECALLED = 0;   // 도구 없이 직전 자료로 답했다가 숫자 확인에서 문장이 빠졌을 때 한 번 더(아래)
      /* 두 번째 시도부터는 화면의 쓰는 중 글을 지우고 '확인 중'으로(10회차 qb06-2·m05-3·m08-4·m11-3·c2-3 — 첫 시도 글이 말풍선에 남은 채 다시 묻기·재시도가 도구를 부르는 동안
         준비 표시 없이 멈춘 것처럼 보여, 사용자·시험 모두 바로가기·단추 없는 반쪽 답을 최종 답으로 봄) */
      let nTry = 0; const again = () => { try { if (typeof root.JDJ_ASTREAM_VIEW === 'function') root.JDJ_ASTREAM_VIEW('', { reset: 1 }); if (typeof root.JDJ_ASTAGE === 'function') root.JDJ_ASTAGE('답을 한 번 더 확인하고 있어요'); } catch (e) {} };
      /* '몇 평' 질문 자료(asst-facts 한 곳): 질문 금액(하나로 증명될 때만)·지역·종류·앞 사용자 말 */
      /* 창구가 들고 있는 인자는 AI 가 보낸 그대로 — 화면이 고쳐 실행한 인자(기간 등)로 바꿔 봄(표·계산·검사가 실제 조회 조건을 보게) */
      const results0 = x => (x && x.results) || used;
      const asRun = rs0 => (rs0 || []).map(x => { const u = x && x.r && used.find(z => z.r === x.r); return u && u.args ? Object.assign({}, x, { args: u.args }) : x; });
      const PY0 = rs0 => { const F = AFX(), G2 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); if (!F || !F.PYQ || !G2 || !G2.moneys || noTools || !F.PYQ.test(t)) return null;
        const fx = x => (G2.spokenFix ? G2.spokenFix(String(x || '')).text : String(x || '')), q = fx(t), cx = { sgg: E.sggList || [], sido: E.sidoList || [] }, codeOf = x => { try { const e = G2.extract(String(x || ''), cx); return e && e.region && e.region.code ? String(e.region.code) : e && e.sido ? 'S:' + e.sido : ''; } catch (e) { return ''; } };
        const qc = codeOf(q), prev = uAll.slice().reverse().map(fx), pc = qc || prev.map(codeOf).find(Boolean) || '', rg = (rs0 || []).map(x => x && x.args && typeof x.args.region === 'string' ? codeOf(x.args.region) : '').find(c => /^\d/.test(c)) || '', code = /^\d/.test(pc) ? pc : rg, bjd = BJDX();
        const names = [].concat(...cx.sgg.map(g => [g.name, String(g.name || '').replace(/(시|군|구)$/, '')].concat(String(g.name || '').split(/\s+/), String(g.name || '').split(/\s+/).map(w => w.replace(/(시|군|구)$/, '')))), ...cx.sido.map(z => [z.name, z.short, String(z.short || '') + '시', String(z.short || '') + '도']), (bjd && bjd.d && bjd.d[code]) || []).filter(w => w && String(w).length >= 2 && q.indexOf(w) >= 0);
        const kd = typesIn(q, '') || [], kinds = kd.length ? kd : (prev.map(x => typesIn(x, '') || []).find(k => k.length) || []);
        return { F, q, prev, kinds, bjd, code, results: rs0, money: F.onlyMoney(q, G2.moneys(q), names), moneysOf: x => G2.moneys(String(x || '')),
          regionOk: a => { if (!pc) return true; const c = codeOf([a.region, a.gu].filter(v => typeof v === 'string').join(' ')); return !!c && (c === pc || (pc.indexOf('S:') === 0 && /^\d/.test(c) && (cx.sgg.find(g => String(g.code) === c) || {}).sido === pc.slice(2))); } }; };
      /* 답과 도구 결과가 어긋나면 AI 에 다시 쓰기 요청(llm-gateway check): '몇 평' 질문인데 평수가 없고, 금액 사이 관계를 화면이 증명할 수 없으면 계산은 AI 가 */
      /* 재건축·재개발 1순위 = 표·첫 단추 1순위(판정은 asst-redev-pick 한 곳) — 순위가 먼저, 이상이 없으면 평수 */
      const RPK = () => root.JDJ_REDEVPICK || (typeof require === 'function' ? (() => { try { return require('./asst-redev-pick.js'); } catch (e) { return null; } })() : null);
      const rankV = rs0 => { const x = (rs0 || []).filter(y => y && y.tool === 'redev_pick' && y.r && y.r.ok && y.r.value && y.r.value.verdict).pop(); return x ? x.r.value.verdict : null; };
      const outCheck = (text0, rs9) => { const rs0 = asRun(rs9); const V = rankV(rs0), K = V && RPK(), n0 = K && K.rankNote ? K.rankNote(text0, V, t) : ''; if (n0) return n0;
        const po = PY0(rs0); if (!po || po.money || po.F.pyIn(text0) || !po.moneysOf(po.q).some(m => +m.v > 0) || !po.F.unitFor(Object.assign(po, { money: 0 }))) return '';
        return "사용자가 '몇 평'을 물었는데 답에 평수가 없어요. 사용자가 말한 금액들의 관계(더하기·빼기·따로 말한 돈)를 문장 뜻대로 정해 쓸 돈을 먼저 밝히고, 이번 도구의 3.3㎡당 값으로 나눈 평수를 '약 N평'으로 쓰세요. 관계가 분명하지 않으면 짐작하지 말고 무엇을 쓸 돈인지 되물으세요"; };
      const once = async tier => { if (nTry++ > 0) again(); used.length = 0; MEMO.clear(); Object.keys(used0).forEach(k => { delete used0[k]; });
        try { return gw && gw.chat ? await gw.chat({ mode: 'v2', lean: LEAN && !noTools ? 1 : undefined, noTools, ctx: noTools ? '' : (LEAN ? [ACON.RULE, FACT_RULE, RECALL, histText(), tyH, ctx] : ['', FACT_RULE, RECALL, cond, tyH, ctx]).filter(Boolean).join('\n'), text: t, turns, pending: null, tools: noTools ? [] : (T ? T.NAMES : []), today: E.today, hq: '', known: '', allow: LEAN ? HIST.map(h => h.label + ' ' + h.say).join(' ') : '', ctab: '', pre: [], tier: tier || undefined, ref: REFON || undefined, check: outCheck, verify: (x, rs9, mt) => { const rs1 = asRun(rs9), PG = AMT ? AMT.periodGap(mt, rs1) : null; const TB = ATB(), M = TB ? TB.mixedSums(x, rs1) : [], W = TB ? TB.misattributed(x, rs1) : [], LW = loanBad(x, rs1, [t].concat(uAll.slice().reverse())), UR = LEAN ? pendingLook(rs1) : []; const FB = factBad(x); return [FB.length ? ATB().sayBad(FB) : '', UR.length ? `아직 확인하지 못한 조회가 있어요(${UR.slice(0, 3).map(z => `${SAFE0(z.say) || z.tool}: ${ACON.LOOK[z.st][0]}`).join(' · ')}) — 거래가 없다는 뜻이 아니에요. ${UR.some(z => z.st === 'wait') ? '돌려준 안내(msg)대로 고쳐 다시 불러' : '조건을 하나도 빼거나 바꾸지 말고 같은 조건으로 area_trades 를 불러'} 확인한 뒤 쓰고, 그래도 못 찾으면 '없다·0건'이 아니라 '확인하지 못했다'고 쓰세요` : '', LW.length && !rs1.some(z => z && z.tool === 'loan_payment' && z.r && z.r.ok) ? '월 상환액이 상환 도구(loan_payment)가 낸 값과 달라요 — 사용자가 말한 원금·기간·금리 그대로 도구를 다시 불러 그 값으로 쓰세요' : '', M.length ? TB.sayMix(M) : '', W.length ? TB.sayMis(W) : '', PG && PG.retry.length && !AMT.told(x, PG.retry.map(AMT.labelRe)) ? `사용자가 원한 기간은 ${PG.want.map(APER.label).join('·')}인데 ${PG.got.map(APER.label).join('·')}만 조회했어요 — months 를 ${PG.retry.join('·')}(으)로 해서 도구를 다시 부르고 그 결과로 쓰세요` : ''].filter(Boolean).join(' · '); } }, run) : null; } catch (e) { return { ok: false, why: 'error' }; } };
      const bad = x => !x || !x.ok || !String(x.text || '').trim();
      r = await once();
      /* 이어 묻기를 도구 없이 직전 자료만 보고 답해 숫자 확인에서 문장이 빠진 경우(9회차 m08-2·c1-2·qb06-2·qb07-3·qb10-3·c2-3 — '전세는 얼마야?'에 지역·값 문장이 빠지고
         '최근 3개월 신고 거래 223건 기준이에요.'만 남음): 한 번만 '이번 턴에 도구를 다시 불러 확인'하라는 말을 붙여 다시 물음(비용 한 번 — 그 경우에만) */
      /* 다시 묻기는 이번 말에 새 지역이 없을 때만(독립 QA #902 8135578041 — '제주 제주시 오피스텔 전세는?'에 부평구 직전 도구를 다시 부르라고 하던 것) · 예산·꺼짐 같은 멈춤 응답은 다시 부르지 않음 */
      const ownRg = (() => { const G1 = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null); try { const e = G1 && G1.extract ? G1.extract(String(t), { sgg: E.sggList || [], sido: E.sidoList || [] }) : null; return !!(e && (e.region || e.sido)); } catch (e) { return false; } })();
      if (r && ctx && !noTools && !ownRg && ((r.ok && Array.isArray(r.dropped) && r.dropped.length) || (!r.ok && r.why === 'num')) && !(r.results || []).some(x => x && x.r && x.r.ok && !x.pre)) {
        RECALL = '<도구 다시 부르기 — 꼭 지킴> 직전 답의 집예보 자료에 있는 숫자를 다시 말하려면 이번 질문에 맞는 도구를 이번 턴에 먼저 부르세요(같은 대상이면 같은 인자로) — 이번 턴 도구 값만 숫자 확인을 통과해요';
        RECALLED = 1; const r2 = await once(); if (r2 && r2.ok && String(r2.text || '').trim()) { r2.won = (+r2.won || 0) + (+r.won || 0); r = r2; } else if (r2 && !r2.ok) { r2.won = (+r2.won || 0) + (+r.won || 0); r = r2; } else if (r) r.won = (+r.won || 0) + ((r2 && +r2.won) || 0); RECALL = ''; }   // 다시 묻기 결과가 멈춤(예산·꺼짐)이면 그 원인으로 — 아래 재시도는 원인별 규칙(RETRY_WHY)대로 멈춤
      /* 상환 계산은 됐는데 AI 글의 숫자만 틀려 답 전체가 빠진 때: 다시 묻지 않고(비용 0) 프로그램이 쓴 계산 결과로 답함 */
      if (bad(r) && r && /^(num|empty)$/.test(String(r.why || 'empty')) && used.some(x => x && x.tool === 'loan_payment' && x.r && x.r.ok)) r = Object.assign({}, r, { ok: true, live: true, why: undefined, text: '실제 금리와 상환액은 은행 심사와 상품에 따라 달라질 수 있어요.', results: r.results || used.slice() });
      if (bad(r) && r && /^(num|empty|rounds)$/.test(String(r.why || 'empty')) && used.some(x => x && x.r && x.r.why === 'loan_multi')) r = Object.assign({}, r, { ok: true, live: true, why: undefined, text: '확인이 필요해요.', results: r.results || used.slice() });
      if (bad(r) && gw && gw.chat) {
        let won0 = (r && +r.won) || 0;
        for (const step of (RECALLED ? ['other'] : ['same', 'other'])) {   // 다시 묻기를 이미 했으면 같은 모델 재시도는 건너뜀 — 전체 호출 수는 예전 상한(3번) 그대로(독립 QA #902 ⑧)
          const why = (r && r.why) || (r ? 'empty' : 'error'); tries.push({ why, srv: r && r.srv ? String(r.srv).slice(0, 20) : undefined, tier: r && r.tier }); if (!RETRY_WHY[why]) break;
          if (step === 'same') await new Promise(res => setTimeout(res, o.retryMs != null ? o.retryMs : 700));
          const tier = step === 'other' ? ((r && r.tier) === 'sol' ? 'luna' : 'sol') : (r && r.tier) || undefined;
          r = await once(tier); won0 += (r && +r.won) || 0;
          if (!bad(r)) { r.won = won0; break; }
        }
        if (!bad(r)) tries.push({ why: 'ok', tier: r.tier }); else if (tries.length < 3 && RETRY_WHY[tries[tries.length - 1].why]) tries.push({ why: (r && r.why) || 'empty', srv: r && r.srv ? String(r.srv).slice(0, 20) : undefined, tier: r && r.tier });
      }
      /* 다음 턴에 알려 줄 최근 조회: AI 가 이번 턴에 부른 자료 조회(정규화된 조건 — used)의 마지막 결과. 마지막이 실패면 그 전 성공은 더 이상 '직전'이 아니므로 비움
         (12/28 #922 — 제주 성공 → 청담동 실패 → 제주 표). 답을 못 만든 턴도 같음 */
      { const q = used.filter(x => x && !x.auto && x.r && !x.r.dup && PREV_T.test(String(x.tool || '')) && x.args), z = q[q.length - 1];
        if (z) PREV = z.r.ok ? [{ tool: z.tool, args: JSON.parse(JSON.stringify(z.args)) }] : []; }
      if (bad(r)) {
        /* AI 가 답을 못 만들었을 때(대표 12/26 '질문 가로채기 완전 제거'): 예전 규칙 답(v1 '집예보 기본 계산')을 보여 주지 않음 — 규칙이 만든 숫자 0개.
           'AI 답을 만들지 못했어요' + 이유 한 줄 + [다시 시도](한도·꺼짐이 아닐 때) + 같은 자료를 보는 화면 바로가기(질문 주제·지역으로) */
        const why = (r && r.why) || 'fail';
        return { msgs: [failMsg(why, text, t)], hst: hst || null, trace: { v2: 1, v2fail: why, v2try: tries, live: false, tools: [], won: (r && +r.won) || 0 } };
      }
      if (r.results) r.results = asRun(r.results);
      const results = (r.results || used).filter(x => !(x && x.r && x.r.dup));   // 같은 호출 되풀이(dup)는 결과에서 뺌 — 표·근거·다음 턴 자료는 첫 결과로
      let rs = results.map(x => x && x.r).filter(Boolean);
      /* 자기모순 검사(대표 12/26 공통 규칙 1 — '오 억 대전 투자': 후보 표를 보여 주고 '실거래 자료를 확인할 수 없어 추천하지 않을게요'): 이번 도구 결과에 자료(후보·표·값)가 있으면
         '자료를 확인할 수 없다·찾지 못했다·추천하지 않겠다' 문장은 빼고 내보냄(그 문장만 — 숫자·표는 그대로) */
      const hasData = (r.results || used).some(x => x && !x.auto && x.r && x.r.ok && x.r.value && ((Array.isArray(x.r.value.items) && x.r.value.items.length) || (Array.isArray(x.r.value.rows) && x.r.value.rows.length) || x.r.tbl || (Array.isArray(x.r.tradeTables) && x.r.tradeTables.length) || x.r.value.head));
      /* 부른 종류 가운데 자료를 못 받은 것이 있으면 '확인하지 못했어요'는 맞는 말 — 빼지 않음. 서로 다른 자료의 건수를 더한 문장은 다시 쓴 뒤에도 남았으면 뺌(12/28 #919) */
      const TB0 = ATB(), failK = TB0 ? TB0.failedQueries(results) : [];
      let body = denyStrip(tidy(r.text), hasData && !failK.length);
      { const M = TB0 ? TB0.mixedSums(body, results) : []; if (M.length) { const b1 = TB0.dropMix(body, M); body = b1 || '조회한 자료는 지역·기간·종류가 서로 달라 더하지 않고 아래 표에 따로 보여 드려요.'; } }
      /* 상환 도구를 쓴 답: 상환 금액은 프로그램이 쓰고 AI 글에서는 설명만(asst-tool-costs loanFinish). 도구가 계산하지 못했으면 근거 없는 상환액 문장을 빼고 되물음 */
      if (used.some(x => x && x.tool === 'loan_payment')) { const XC = root.JDJ_XCOST || (typeof require === 'function' ? (() => { try { return require('./asst-tool-costs.js'); } catch (e) { return null; } })() : null), said = [t].concat(uAll.slice().reverse());
        const MU = used.filter(x => x && x.tool === 'loan_payment' && x.r && x.r.why === 'loan_multi').pop();
        if (MU && !used.some(x => x && x.tool === 'loan_payment' && x.r && x.r.ok)) body = MU.r.value.ask;   // 대출이 여럿인 질문: AI 글의 금액 대신 확인 질문 한 줄
        else if (XC && XC.loanFinish && used.some(x => x && x.tool === 'loan_payment' && x.r && x.r.ok)) body = XC.loanFinish(body, used, said);
        else { const LW = loanBad(body, used, said); LW.forEach(x => { body = String(body).split(x).join(''); }); body = String(body).replace(/\n{3,}/g, '\n\n').trim(); if (LW.length) body = ['월 상환액을 정확히 계산하려면 빌릴 금액과 갚을 기간을 한 번만 더 알려 주세요.', body].filter(Boolean).join('\n\n'); } }
      /* 견줄 한쪽이 모자라면 프로그램이 같은 조건으로 그곳을 마저 조회해 답을 끝냄('확인하지 못했다'로 피하지 않게 — 1/2 실제 AI 광교 전세). 표를 붙이는 결과에는 넣지 않음 */
      if (LEAN) { const TB = ATB(), miss = factBad(body).find(o => o.t === 'none' && o.pts && o.pts.length === 2); if (miss && TB) { try {
        const tl = /전세가율|수익률/.test(miss.k) ? 'region_lease' : 'area_trades', base = [...used].reverse().find(x => x.tool === tl && x.r && x.r.ok && x.args) || (HPT.filter(p => p.ok && p.tool === tl).slice(-1)[0] || null), ba = base && base.args; if (ba && T.TOOLS[tl]) for (const p of miss.pts) { const args = Object.assign({}, ba, { region: p.at.region, dong: p.at.dong || undefined }); if (!args.dong) delete args.dong; if (!args.region || (p.ok && !p.wide && p.tool === tl && JSON.stringify(condX({ tool: tl, args: p.args || {} })) === JSON.stringify(condX({ tool: tl, args: ba })))) continue; if (!args.dong && p.name && String(args.region).split(' ').pop() !== p.name && T.lifeArea && await T.lifeArea(p.name, args, EV)) args.dong = p.name; const r2 = await T.run({ id: 'v2cmp', tool: tl, args }, EV).catch(() => null); if (r2) { const x2 = { tool: tl, args, said: p.name, r: withLook(tl, r2), fill: 1 }; used.push(x2); } } } catch (e) {} } }
      /* 이번 질문에 적은 곳이 둘 이상인데 한 곳만 조회하고 끝냄('송파구랑 부산 수영구 비교'에 수영구는 자료가 없다고 함): 같은 조건으로 마저 조회해 값을 적음 */
      if (LEAN && T.TOOLS.area_trades) { try { const P2 = placesIn(t).filter(p => p && !p.amb && (p.codes || []).length === 1), base = [...used].reverse().find(x => x.tool === 'area_trades' && x.r && x.r.ok && !x.auto && x.args), seenP = p => used.some(x => x.r && x.r.ok && x.args && x.args.region && (q => q && ACON.overlap(q, p))(placeCodes([x.args.region, x.args.dong].filter(Boolean).join(' ')))); if (P2.length > 1 && base && P2.some(seenP)) for (const p of P2.filter(z => !seenP(z) && !(ACON.isOut && ACON.isOut(t, z))).slice(0, 3)) {
        const args = Object.assign({}, base.args, { region: p.gu || (p.dong ? p.name.replace(new RegExp('\\s*' + p.dong + '$'), '') : p.name) }); delete args.dong; if (p.dong) args.dong = p.dong; const r2 = await T.run({ id: 'v2two', tool: 'area_trades', args }, EV).catch(() => null); if (!r2) continue; const x2 = { tool: 'area_trades', args, said: p.dong || String(p.name).split(' ').pop(), r: withLook('area_trades', r2), fill: 1 }; used.push(x2); const TB = ATB(), line = x2.r.ok && TB ? TB.sumLine(x2) : ''; if (!line) continue;
        const w = [p.dong, String(p.name).split(' ').pop()].filter(Boolean).map(z => z.replace(/(시|군|구|동)$/, '')).filter(z => z.length > 1), no = z => w.some(y => z.indexOf(y) >= 0) && /(못|없|않|어렵|안\s*돼)/.test(z); body = String(body).split('\n').map(l => (/^\s*\|/.test(l) ? l : l.split(/(?<=[.!?])\s+/).filter(z => !no(z)).join(' '))).join('\n'); const C = TB.compares(PTS()).map(TB.sayCmp).filter(z => z && w.some(y => z.indexOf(y) >= 0)); body = [body.trim(), line, C.pop() || ''].filter(Boolean).join('\n\n'); } } catch (e) {} }
      { const L = factBad(body); if (L.length) { body = ATB().fixBad(body, L);
          /* 틀린 문장을 모두 빼 본문이 비면 빈 답으로 내보내지 않음: 조회한 값으로 만든 문장을 적고, 그것도 없으면 설명을 뺐다고 밝힘 */
          if (!String(body).split('\n').some(l => l.trim() && !/^\s*\|/.test(l))) { const TB = ATB(), Y = YP(), many = new Set(Y.map(p => p.src)).size > 1, ys = uniq(Y.map(p => TB.sayPair(many ? Object.assign({}, p, { who: p.place || (p.names || [])[0] }) : p))).slice(0, 6), ls = ys.length ? ys : uniq(used.filter(x => x && x.tool === 'area_trades' && x.r && x.r.ok && !x.r.dup).map(TB.sumLine).filter(Boolean)).slice(0, 4); body = [ls.length ? ls.join(' ') : '조회한 값과 맞지 않는 설명은 뺐어요. 정확한 값은 아래 자료에서 확인해 주세요.', String(body).trim()].filter(Boolean).join('\n\n'); } } if (LEAN && ATB() && ATB().splitRent) body = ATB().splitRent(body); }   // 계산된 비교·1년 전 비교와 다른 문장은 다시 쓴 뒤에도 남았으면 빼고 계산값으로
      { const W = TB0 ? TB0.misattributed(body, results) : []; if (W.length) body = TB0.fixMis(body, W); }   // 다른 조회의 숫자를 제 것처럼 쓴 문장(분양권 707건)은 다시 쓴 뒤에도 남았으면 뺌
      { const V = rankV(results), K = V && RPK(); if (K && K.rankStrip) body = K.rankStrip(body, V); }   // 다시 써도 1순위가 표와 다르면 그 단정 문장은 내보내지 않음
      const MT0 = (AMT && r.meta) || null, MT = MT0 && LEAN ? Object.assign({}, MT0, { months: ACON.periodTok(t) }) : MT0, GAP = MT ? AMT.periodGap(MT, results) : null;
      /* 다시 쓰게 했는데도 AI 가 적은 '원한 기간'과 받은 기간이 다르고 본문이 그 사실과 어긋나면, 문장을 골라 지우지 않고 받은 표 값만으로 쓴 짧은 답으로 바꿈(ChatGPT #943) */
      if (GAP) { const nm = L => L.map(APER.label).join('·'), good = results.filter(x => x && x.tool === 'area_trades' && x.r && x.r.ok && GAP.want.indexOf(+(x.args || {}).months) >= 0), noNo = !(MT.drop && MT.drop.length) ? good : good.filter(x => MT.drop.indexOf(String((x.args || {}).kind)) < 0);
        const safe = () => { const L = TB0 ? noNo.slice(0, 4).map(TB0.sumLine).filter(Boolean) : []; return L.length ? L.join('\n') : '받은 자료를 아래 표에 정리했어요.'; };
        const badX = GAP.extra.length && (AMT.says(body, GAP.extra.map(AMT.labelRe)) || !!(TB0 && TB0.hasOnly(body, GAP.items, good)) || /(전자|후자|두\s*기간)/.test(body)), badM = GAP.miss.length && !AMT.told(body, GAP.miss.map(AMT.labelRe));
        if (GAP.none) body = `물어보신 ${nm(GAP.miss)} 자료는 확인하지 못했어요. 같은 기간으로 한 번 더 물어봐 주시면 다시 찾아볼게요.`;
        else if (badM) body = `${safe()}\n\n${nm(GAP.miss)} 자료는 이번에 확인하지 못해 비교는 하지 않았어요.`;
        else if (badX) body = safe(); }
      const body0 = body, inWant = x => !GAP || GAP.items.indexOf(x) < 0, SHOWN0 = MT ? AMT.shown(MT, results) : null, SHOWN = SHOWN0 && SHOWN0.filter(inWant), PK = TB0 ? TB0.pick(results.filter(inWant), body0, SHOWN && SHOWN.length ? SHOWN : SHOWN0 && !SHOWN0.length ? SHOWN0 : null, MT && MT.drop) : null, hidden = x => !inWant(x) || !!(PK && PK.hide.indexOf(x) >= 0);   // 이번 답에 붙이지 않는 실거래 결과 — 표·핵심 숫자·기준일에서 같이 뺌
      rs = results.filter(x => !hidden(x)).map(x => x && x.r).filter(Boolean);
      /* 숫자 답의 한계 한 줄(7회차 — 한계·확인할 점 없는 답 18→28: 전세 대표값·거래량·취득세 답이 숫자만 말하고 끝남): 답에 한계·확인 말이 없으면 쓴 도구에 맞는 한 줄을 붙임(숫자 없는 일반 안내) */
      /* 한계 말 판정(문서 이름만 나온 것은 한계 아님 — 독립 QA #903 8134930418: '등기 수수료'·'등기부등본을 제출해요'·'건축물대장은 아파트예요'에 한계 줄이 사라지던 것 → 확인·열람 문맥일 때만) · 대화 품질 기준(DQ5)과 같은 낱말로(9회차 DQ5 15턴 — '참고값'·'판단할 수는 없고'를 한계 말로 보고 한 줄을 붙이지 않았는데 품질 기준은 한계로 보지 않음) */
      { const LIMW = /다만|단,|주의|한계|확인(이|해|하|할|된|되)|다를\s*수|달라질\s*수|아니에요|아닙니다|과거\s*(거래|신고)|신고(된|가)\s*(과거|늦)|호가|(현장\s*)?실사[^.\n]{0,10}(필요|해|하)|(등기부?\s*(등본)?|건축물대장|토지이용계획)[^.\n]{0,15}(확인|떼|열람|살펴|보세요|봐야|필요)|은행\s*(심사|감정)|단정|어림|참고(용|로|만|해|하)|가정|반영하지\s*않|빠져|포함하지\s*않|정확한\s*[^.\n]{0,10}(은|는)|될\s*수\s*있|추가될|초과하면|경우로\s*(했|계산)|기준이며|(이면|라면)\s*달라|별도(이|로|예)/;
        const tl = (r.results || used).filter(x => x && x.r && (x.r.ok || (x.r.value && Array.isArray(x.r.value.cases) && x.r.value.cases.length))).map(x => x.tool),   // 주택 수별 경우 계산(cases)도(9회차 m03-4 취득세)
        LINE = [[/^(recent_trades|area_trades|region_lease|villa_gap|market_lookup|comm_price|nonres_rank|region_rank|budget_search|price_check)$/, '신고된 실거래 기준이라 지금 나와 있는 매물 호가와는 다를 수 있어요.'],
          [/^trade_volume$/, '거래량 변화만으로 가격이 오르거나 내린다고 단정하긴 어려워요.'], [/^(acq_tax|transfer_tax|closing_costs|comp_tax|prop_tax)$/, '실제 세액은 취득·양도 시점과 주택 수 판정에 따라 달라질 수 있어 신고 전에 확인이 필요해요.'],
          [/^(loan_limit|afford|comm_loan|jeonse_loan)$/, '실제 한도와 금리는 은행 심사로 정해져요.']], hit = LINE.find(([re]) => tl.some(n => re.test(n)));
        /* 도구별 한계 문맥으로 확인(독립 QA #903 8135681434 — '1주택 기준이며'·'보증금은 별도로'·'취득세를 포함하지 않아요'처럼 범위 설명 낱말로 한계를 건너뛰던 것):
           쓴 도구의 종류마다 그 종류의 한계(시세 = 호가·과거 신고 차이, 거래량 = 가격 방향 단정 불가, 세금 = 시점·주택 수·신고 전 확인, 대출 = 은행 심사)가 답에 없으면 그 줄을 붙임(종류가 둘이면 둘 다, 최대 2줄) */
        /* 한계는 '대상 + 한계 뜻'이 함께 있을 때만(독립 QA #903 8136286214 — '매물 가격은 5억 5,000만 원'·'관리비는 층에 따라 달라질 수 있어요'를 한계로 보던 것) */
        const CATL = [/((호가|매물\s*(가격|시세|보증금))[^.\n]{0,20}(다를|달라|차이가\s*(있|날))|(실거래|신고(된|가)?)[^.\n]{0,25}(과거|늦게|늦어|다를\s*수|달라질\s*수))/, /(단정(하긴|하기는|할\s*수는)?\s*어렵|단정할\s*수\s*없|가격\s*방향[^.\n]{0,15}(알\s*수\s*없|어렵))/, /((세액|세금|취득세|양도세|종부세|재산세)[^.\n]{0,25}(달라질|다를|바뀔)|신고\s*(전|하기\s*전|할\s*때)[^.\n]{0,15}확인|주택\s*수\s*(판정|에\s*따라))/, /((한도|금리|대출)[^.\n]{0,25}(심사|달라질|다를|바뀔)|은행[^.\n]{0,10}(심사|감정))/];
        /* 절마다 확인(독립 QA #911 8136968543 — '매물 가격은 5억 원이고 관리비는 층에 따라 달라질 수 있어요'처럼 한 문장 안 다른 주어의 '달라질'을 그 도구의 한계로 읽던 것):
           마침표·쉼표뿐 아니라 '…이고·…이며·…하고·…지만·…는데·그리고' 로 이어진 절을 나눠, 대상과 한계 뜻이 같은 절에 있을 때만 한계로 봄 */
        const clauses = String(body).split(/[.!?\n]+|,\s*|(?<=(?:이고|이며|하고|지만|는데|이고요|인데))\s+|\s+(?:그리고|하지만|또한|반면)\s+/).filter(x => x && x.trim());
        if (/\d/.test(body)) { const adds = []; LINE.forEach(([re, line], ci) => { if (adds.length < 2 && tl.some(n => re.test(n)) && !clauses.some(c => CATL[ci].test(c))) adds.push(line); }); if (adds.length) body = `${body}\n\n${adds.join(' ')}`; }
        void LIMW; void hit; }
      /* 핵심 숫자 보장(8회차 숫자 결합 10턴 — s120·s161 '적당한 가격이야?'·c0-1 '시세 어때?': 표에는 지역 대표값이 있는데 AI 글 첫 문단에 기간 가운데값·거래 수가 없음):
         가격 판단(price_check 지역 비교)·시세 질문 흐름(region_rep) 결과의 맨 위 기간 줄(거래 수·거래가 가운데값·실제 날짜)이 첫 문단에 없으면 그 줄을 한 문장으로 첫 문단 뒤에(값은 도구 표 그대로 — 지어낸 숫자 없음) */
      { const AF1 = root.JDJ_FACTS || (typeof require === 'function' ? (() => { try { return require('./asst-facts.js'); } catch (e) { return null; } })() : null);
        let key = null;
        const presaleOnly = PK && PK.show.length === 1 && PK.show[0].args.kind === 'presale';   // AI 가 분양권 실거래로 답함
        if (AF1 && AF1.factsOf) for (const x of (r.results || used)) { if (!x || !x.r || !x.r.ok || !x.r.value || hidden(x)) continue;
          if (((x.tool === 'price_check' && x.r.value.fallback === 'area') || (x.tool === 'area_trades' && /(시세|얼마|가격|적당|싼\s*거|비싼|어때|나왔는데)/.test(String(t || '')) && !PERIOD_SAID.test(String(t || ''))) || (presaleOnly && x === PK.show[0])) && Array.isArray(x.r.tradeTables)) {   // 분양권 실거래 질문도(10회차 qa0110·qa0810 — 첫 문단이 '나눠 봤어요'뿐)   // 지역 실거래 표(area_trades)로 답한 시세·가격 판단도(8회차 LOCAL s161 — 같은 질문이 area_trades 경로로도 감)
            const st = x.r.tradeTables.find(g => g && Array.isArray(g.months) && Array.isArray(g.rows) && g.rows.length);
            if (st) { const lab = String(st.rows[0][0] || '').split('\n')[0].trim(); key = AF1.factsOf('area_trades', { ok: true, tradeTables: [Object.assign({}, st, { rows: [st.rows[0]] })] }).filter(f => f.t.indexOf(lab) === 0); } }
          else if (x.r.value.region_rep && Array.isArray(x.r.value.region_rep.facts) && /^시세 질문/.test(String(x.r.value.region_rep.use || ''))) key = x.r.value.region_rep.facts.map(f => Object.assign({}, f, { t: String(f.t).replace(/^지역 대표값\s*/, '') }));
          if (key && key.length) break; }
        /* 시세·가격 판단 질문인데 이번 결과에 기간표가 없으면(10회차 c4-1·s082-1 market_lookup·public_stats, l083-1 building_price, l101-1 '통건물 60억 싼 거야?' 순위만, s120-1·l083-1 면적대 값만):
           화면이 같은 지역·종류 area_trades(기간 공통 규칙)를 한 번 불러 맨 위 기간 줄로 같은 한 문장(공공 자료 읽기 — AI 호출 아님) */
        /* 조건 보존(ChatGPT #914 HOLD 04:18Z ②): 일반 AI 비교(noTools)·세금·대출 등 다른 주제는 부르지 않음 · 거래 종류는 질문대로(전세·월세 = rent) · 면적·가격대를 말했으면(지역 전체 값과 맞지 않음) 부르지 않음 · 동을 말했으면 동까지 */
        const Q4 = String(t || ''), RENTQ = /(전세|월세|전월세|보증금)/.test(Q4), OTHERQ = /(취득세|양도세|종부세|재산세|세금|대출|한도|금리|청약|가점)/.test(Q4), AREAQ = /\d+(?:\.\d+)?\s*(㎡|m2|제곱|평(?!당|형)|평형)|(소형|중형|대형)/.test(Q4), BANDQ = /(이하|이상|미만|초과|까지|사이|억\s*대|천\s*(만\s*)?(원\s*)?대|~)/.test(Q4);
        /* AI 가 이번 턴에 자료를 받아 답한 때만 — AI 조회가 실패했거나 '확인할 수 없어요'라고 답했으면 화면이 대신 다른 자료를 붙이지 않음(#922 와 합친 원칙) */
        const aiGot = results.some(x => x && !x.auto && x.r && x.r.ok && (PREV_T.test(String(x.tool || '')) || /^(public_stats|region_stats|price_trend)$/.test(String(x.tool || '')))) && !failK.length && !DENY.test(tidy(r.text));
        if (!LEAN && aiGot && !(key && key.length) && !noTools && !OTHERQ && !AREAQ && !BANDQ && AF1 && AF1.factsOf && /(시세|얼마|가격|적당|싼\s*거|비싼|어때|나왔는데)/.test(Q4) && !PERIOD_SAID.test(Q4) && !(r.results || used).some(x => x && /^(danji_find|recent_trades|danji_compare)$/.test(x.tool))) {
          const KK = { apt: 'apt', villa: 'villa', offi: 'offi', house: 'house', shop: 'shop', comm: 'shop', building: 'building', bldg: 'building', land: 'land', factory: 'factory' }, kd0 = KK[(typesIn(Q4, '') || [])[0]], kd1 = RENTQ && !/^(apt|villa|offi|house)$/.test(String(kd0 || '')) ? '' : kd0;   // 상가(comm)·통건물(bldg) 낱말도(원래 반례 — 통건물·상가 시세에 보장이 0번)
          const G1k = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null), ur1 = G1k ? userRegion([t].concat(uSents.slice(1, 4)), G1k, x => (G1k.spokenFix ? G1k.spokenFix(String(x || '')).text : String(x || ''))) : null, rg1 = ur1 && ur1.codes && ur1.codes.length === 1 ? ur1.said : '';
          const dg1 = (() => { if (!rg1 || !G1k || !G1k.extract) return ''; const cx = { sgg: E.sggList || [], sido: E.sidoList || [] }, e0 = G1k.extract(rg1, cx), rc = e0 && e0.region ? String(e0.region.code) : ''; for (const m of Q4.matchAll(/(?:^|\s)([가-힣]{1,6}\d?가?(?:동|읍|면))(?=\s|$|[,.?!]|에|의|은|는|쪽|근처|에서)/g)) { const e1 = G1k.extract(m[1], cx); if (rc && e1 && e1.region && String(e1.region.code) === rc && rg1.indexOf(m[1]) < 0) return m[1]; } return ''; })();
          if (kd1 && rg1) { let r4 = null; try { r4 = await T.run({ id: 'v2key', tool: 'area_trades', args: Object.assign({ kind: kd1, deal: RENTQ ? 'rent' : 'sale', region: rg1 }, dg1 ? { dong: dg1 } : {}) }, EV); } catch (e) { r4 = null; }
            const st = r4 && r4.ok && Array.isArray(r4.tradeTables) ? r4.tradeTables.find(g => g && Array.isArray(g.months) && Array.isArray(g.rows) && g.rows.length) : null;
            if (st) { const lab = String(st.rows[0][0] || '').split('\n')[0].trim(); key = AF1.factsOf('area_trades', { ok: true, tradeTables: [Object.assign({}, st, { rows: [st.rows[0]] })] }).filter(f => f.t.indexOf(lab) === 0); } } }
        const nz = z => String(z || '').replace(/[\s,]/g, '');
        const senOf = ky => { const med = ky && ky.find(f => /거래가 가운데값$/.test(f.t)), cnt = ky && ky.find(f => /거래 수$/.test(f.t)); if (!med) return null;
          const lab = med.t.replace(/\s*거래가 가운데값$/, ''), sp = (/(\d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2} 계약)/.exec(med.s) || [])[1] || '', nb = (/([\d,]+건)/.exec(med.s) || [])[1] || '', kd = String(med.kind || '').replace(/\s+·\s+/g, ' ').trim();
          return { v: med.v, sen: `${kd ? kd + ' ' : ''}${lab}${sp ? `(${sp})` : ''} 거래는 ${cnt ? cnt.v : nb}이고, 거래가 가운데값은 ${med.v}${nb && cnt && nz(nb) !== nz(cnt.v) ? `(${nb} 기준)` : ''}이에요.` }; };
        const topOf = x => { const st = AF1 && AF1.factsOf && x.r.tradeTables.find(g => g && Array.isArray(g.months) && Array.isArray(g.rows) && g.rows.length); if (!st) return null;
          const lab = String(st.rows[0][0] || '').split('\n')[0].trim(); return AF1.factsOf('area_trades', { ok: true, tradeTables: [Object.assign({}, st, { rows: [st.rows[0]] })] }).filter(f => f.t.indexOf(lab) === 0); };
        /* 분양권과 다른 종류 표를 나란히 붙이는 답: 종류마다 이름·지역·기간을 붙인 한 줄씩(본문에 그 가운데값이 없을 때만) — 한쪽 값만 말해 다른 쪽 값처럼 읽히지 않게(#919) */
        const many = PK && PK.multi && PK.show.some(x => x.args.kind === 'presale') ? PK.show.map(x => senOf(topOf(x))).filter(z => z && nz(body).indexOf(nz(z.v)) < 0).map(z => z.sen) : [];
        const one = many.length ? null : senOf(key), paras = String(body).split(/\n\s*\n/), i0 = paras.findIndex(p => p.trim() && !/^\s*\|/.test(p)), p0 = i0 >= 0 ? paras[i0] : '';
        const add = many.length ? many.join('\n') : one && nz(p0).indexOf(nz(one.v)) < 0 ? one.sen : '';
        /* 가운데값만 말하고 건수·기간이 빠짐(ChatGPT #914 — '1억 5천'만 있고 120건·기간 없음): 같은 묶음의 기간·건수를 한 문장 */
        const med1 = !add && !many.length && one && key.find(f => /거래가 가운데값$/.test(f.t)), cnt1 = med1 && key.find(f => /거래 수$/.test(f.t)), cv1 = med1 ? (cnt1 ? cnt1.v : (/([\d,]+건)/.exec(med1.s) || [])[1] || '') : '';
        if (cv1 && i0 >= 0 && !new RegExp('(?<![\\d,])' + nz(cv1).replace(/건$/, '') + '\\s*건').test(String(p0).replace(/,/g, ''))) {
          const lab = med1.t.replace(/\s*거래가 가운데값$/, ''), sp = (/(\d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2} 계약)/.exec(med1.s) || [])[1] || '';
          paras.splice(i0 + 1, 0, `이 가운데값 ${med1.v}은 ${lab}${sp ? `(${sp})` : ''} 거래 ${cv1} 기준이에요.`); body = paras.join('\n\n'); }
        if (add) { if (i0 >= 0) paras.splice(i0 + 1, 0, add); else paras.unshift(add); body = paras.join('\n\n'); } }
      /* 계산식 질문의 숫자 예시 보장(8회차 qb05-4 LOCAL — '연 수익률 계산식만 설명'에 식만 말하고 직전 답의 북구 총수익률 연 8.3% 같은 집예보 값이 빠짐):
         수익률 계산식을 묻고 답에 % 값이 없으면, 이번 결과(yield_ref)나 직전 답 자료의 '건물 총수익률' 줄 중 대화 지역 줄을 그대로 한 문장(값·기간 그대로 — 새 계산 없음) */
      if ((/(계산식|공식|식만|식\s*(을|좀)?\s*(알려|설명)|어떻게\s*계산)/.test(String(t || '')) || (r.results || used).some(x => x && x.r && x.r.value && x.r.value.yield_ref)) && YQ.test(uSents.slice(0, 2).join(' ')) && !/\d+(?:\.\d+)?\s*%/.test(body) && !/((이|그|해당|이번)\s*(건물|집|매물|호실)|실제\s*(임대료|수익률|월세))/.test(String(t || ''))) {   // 개별 건물 실제 값을 물으면 지역 값으로 대신하지 않음(독립 QA #902 8135578041)   // 9회차 qb05-5: 수익률 자료(yield_ref)를 받은 답이면 계산식 질문이 아니어도
        const src0 = [].concat(...(r.results || used).map(x => x && x.r && x.r.value && x.r.value.yield_ref ? [{ head: x.r.value.yield_ref.head, rows: x.r.value.yield_ref.rows || [] }] : x && x.tool === 'region_lease' && x.r && x.r.ok && x.r.value && Array.isArray(x.r.value.rows) ? [{ head: x.r.value.head, rows: x.r.value.rows }] : []));
        if (!src0.length && ctx) { const m0 = /region_lease [^\n]*?→\s*([^\n·]*?(?:\([^)]*\))?[^\n·]*?) · 줄\(도구 값[^)]*\):\s*([^\n]+)/.exec(String(ctx)); if (m0) src0.push({ head: m0[1], rows: m0[2].split(' | ') }); }
        const tr = String(talkRegion || ''), pick = src0.map(sx => { const rws = (sx.rows || []).filter(l => /총수익률\s*연\s*\d/.test(String(l))); const hd = /총수익률\s*가운데값\s*(연\s*\d+(?:\.\d+)?%)/.exec(String(sx.head || '')); return { sx, row: rws.find(l => tr && tr.indexOf(String(l).split(' — ')[0].trim()) >= 0) || (rws.length === 1 ? rws[0] : null) || (hd ? `${String(sx.head).split(/\s+(?:다가구|단독)/)[0]} — 건물 총수익률 ${hd[1]}` : null) }; }).find(z => z.row);
        if (pick) { const gu = String(pick.row).split(' — ')[0].trim(), y0 = (/총수익률\s*(연\s*\d+(?:\.\d+)?%)/.exec(String(pick.row)) || [])[1], sp = (/\((\d{4}\.\d{2}\.\d{2}~\d{4}\.\d{2}\.\d{2} 계약)\)/.exec(String(pick.sx.head || '')) || [])[1] || '', wl = (/월세\s*(보증금[^()·]*·\s*월\s*[\d,]+만\s*원)/.exec(String(pick.row)) || [])[1];
          if (y0) body = `${body}\n\n예시로 집예보 자료에서 ${gu} 단독·다가구 건물 총수익률 가운데값은 ${y0}${sp ? `(${sp})` : ''}${wl ? `, 월세 가운데값은 ${wl}` : ''}이에요. 이 식에 실제 월세와 매입가를 넣으면 그 건물의 수익률이 나와요.`; } }
      /* 이어 묻기 답 첫 문단에 대화 지역(9회차 조건 유지 6턴 — 이어 묻는 답에 지역을 말하지 않음): 이번 말에 새 지역이 없고 첫 문단에 대화 지역 낱말이 없으면 '○○ ○○ 기준이에요.'를 앞에 */
      /* 이어 묻기 근거 = 이번 턴 도구가 대화 지역으로 값을 냈을 때만(독립 QA #902 8134929806 ⑤~⑦·8135578041 — 감사·새 주제·일반 계산·인접 구에 앞 지역을 붙이던 것, 낱말로 막으면 '고마워. 그럼 전세는?' 같은 진짜 이어 묻기가 빠짐) */
      const toolRgs = (r.results || used).filter(x => x && x.r && x.r.ok && !x.auto && x.args).map(x => [x.args.region, x.args.dong, x.r.value && x.r.value.dong, x.args.danji && x.args.danji.dong].filter(v => typeof v === 'string' && v).join(' ')).filter(Boolean);
      if (!LEAN && cond && toolRgs.length && turns.some(x => x.r === 'b')) { const G0r = E.G || root.JDJ_GUIDE_CORE || (typeof require === 'function' ? (() => { try { return require('./guide-core.js'); } catch (e) { return null; } })() : null);
        const pl = ((/지역 (.+?)(?:\s·\s|\n|$)/.exec(cond) || [])[1] || '').trim(), kd = ((/종류 (.+?)(?:\s·\s|\n|$)/.exec(cond) || [])[1] || '').trim(), toks = pl.split(/\s+/).filter(w => /(시|군|구|동|읍|면)$/.test(w) && w.length >= 2 && !/(특별시|광역시|특별자치시|도)$/.test(w));
        const own = G0r && G0r.extract ? (() => { try { const e = G0r.extract(String(t), { sgg: E.sggList || [], sido: E.sidoList || [] }); return e && (e.region || e.sido); } catch (e) { return null; } })() : null;
        const paras = String(body).split(/\n\s*\n/), i0 = paras.findIndex(p => p.trim() && !/^\s*\|/.test(p));
        /* 같은 지역 판정은 시·군·구 코드로(독립 QA #902 8136285962 — '광주 북구' 대화 뒤 '부산 북구' 결과에 광주 접두: 구 이름만 같음). 코드를 못 풀면 동 이름(…동·읍·면)이 같을 때만 */
        const cxR = { sgg: E.sggList || [], sido: E.sidoList || [] }, codeOf = x => { try { const e = G0r && G0r.extract ? G0r.extract(String(x || ''), cxR) : null; return e && e.region && e.region.code ? String(e.region.code) : ''; } catch (er) { return ''; } }, plCode = codeOf(pl);
        const sameRg = toks.length && toolRgs.some(g => { const gc = codeOf(String(g).split(/\s+(?=[가-힣]+(?:동|읍|면|리)(?:\s|$))/)[0]) || codeOf(g);   // 도구 지역 칸(시·군·구)만 먼저 — 동까지 붙이면 같은 이름 동(태화동: 울산 중구·안동)으로 지역을 못 풀던 것(10회차 qb07-2)
          if (plCode && gc) return gc === plCode; return toks.some(w => /(동|읍|면)$/.test(w) && w.length >= 2 && g.indexOf(w) >= 0); });
        if (pl && toks.length && sameRg && !own && i0 >= 0 && !toks.some(w => paras[i0].indexOf(w) >= 0 || (w.replace(/(시|군|구)$/, '').length >= 2 && paras[i0].indexOf(w.replace(/(시|군|구)$/, '')) >= 0))) {
          const sdL = (E.sidoList || []).slice().sort((a, b) => String(b.name || '').length - String(a.name || '').length), sd0 = sdL.find(x => x && x.name && pl.indexOf(String(x.name) + ' ') === 0), shortPl = sd0 && sd0.short ? String(sd0.short) + pl.slice(String(sd0.name).length) : pl;   // 시·도는 짧은 이름(인천·전남광주 — 화면 지역 사전)
          paras[i0] = `${shortPl}${kd ? ' ' + kd : ''} 기준이에요. ${paras[i0].replace(/^\s+/, '')}`; body = paras.join('\n\n'); } }
      /* 소득을 모르는 대출 한도면 끝에 한 번 묻기(대표 12/27 — 소득을 가정하지 않고 묻기, v1 과 같은 문장) */
      { const LQ = (r.results || used).map(x => x && x.r && x.r.ok && x.r.value && x.r.value.next_ask && x.tool === 'loan_limit' ? x.r.value.next_ask : '').find(Boolean);
        if (LQ && !/(소득|연봉)[^.\n]{0,40}(알려|말씀)/.test(body)) body = `${body}\n\n${LQ}`; }
      /* 열린 질문(어디·추천·투자 괜찮을까) 답 구성 보장(9회차 대화 품질 DQ1 기준 10턴·DQ4 목적별 9턴 — '그럼 일억 정도면 어디를 볼 수 있어?'에 고른 기준·목적별 정리가 빠짐):
         후보 목록 결과가 있으면 ① 고른 기준 한 문장(도구 head 의 조건 그대로) ② 목적별 두 줄(화면이 표 전체로 센 extremes 값 그대로 — 새 숫자 없음)이 없을 때만 붙임 */
      { const lr = (r.results || used).filter(x => x && x.r && x.r.ok && x.r.value && /^(budget_search|nonres_rank|region_rank)$/.test(x.tool) && ((Array.isArray(x.r.value.items) && x.r.value.items.length >= 2) || (Array.isArray(x.r.value.rows) && x.r.value.rows.length >= 2))).pop();
        if (lr && OPEN_Q.test(String(t || ''))) { const v = lr.r.value, paras = String(body).split(/\n\s*\n/), i0 = paras.findIndex(p => p.trim() && !/^\s*\|/.test(p));
          const CRIT = /기준으로\s*(골랐|정리했|뽑았|비교했|순위|봤|찾았|추렸|정리|비교|골라)|순위\s*기준|기본값|기본으로|조건(으로|에 맞춰)\s*(찾|골라|정리)|탐색\s*기준|(을|를)\s*대상으로|(골라|추려|뽑아)\s*봤|말씀(하지|이)\s*않으셔서/;
          const hd = String(v.head || '').split(/\s+—\s+/)[0].replace(/\s+/g, ' ').trim();
          /* 표 제목 꼴('… 낮은 거래 5건')은 문장에서 '… 낮은 순 기준'으로(10회차 l002·l102·l152·l120·r1-3 — 첫 문단 끝이 표 제목처럼 읽혀 판정이 첫 문단을 표로 보고 핵심 숫자·기준을 놓침) */
          const hd2 = hd.replace(/\s*(?:거래|동|단지|건물|곳|후보)\s*\d+\s*(?:건|곳)\s*$/, ''), crit = hd2 !== hd && /(낮은|높은|가까운|많은|적은|큰|작은)$/.test(hd2) ? `${SAFE0(hd2)} 순 기준으로 골랐어요.` : `${SAFE0(hd)} 조건을 기준으로 골랐어요.`;
          if (i0 >= 0 && hd && !CRIT.test(body)) paras[i0] = `${paras[i0].replace(/\s+$/, '')} ${crit}`;
          /* 1위 심층 한 문장 보장(10회차 DQ3 '상위 후보 심층 설명 없음' l002·l102·l152·l043 — '1위 자세히' 소제목 아래 연식·면적만, 금액·단가가 없음):
             '1위·첫 번째·가장·특히' 뒤 400자 안에 숫자 2개 이상이 없으면 1위 줄(도구 값 그대로)로 '특히 1위 …' 한 문장을 첫 문단 끝에 */
          { const AS5 = root.JDJ_ASTYLE || (typeof require === 'function' ? (() => { try { return require('./asst-style.js'); } catch (e) { return null; } })() : null), NUM = /\d[\d,.]*\s*(억|만|원|%|㎡|평|년|분|m)/g;
            /* 판정은 asst-style rankDeep 한 곳: 1위 후보를 말한 같은 문장에 1위 줄의 순위 기준 값(단위 포함 정확한 수치)이 있을 때만 이미 설명한 것 */
            const D3 = AS5 && AS5.rankDeep && Array.isArray(v.rows) ? AS5.rankDeep(paras.join('\n\n'), v.rows, `${v.sort_basis || ''} ${v.head || ''} ${(lr.r.tbl && lr.r.tbl.sort_basis) || ''}`) : null;
            /* 순위 도구(nonres_rank·region_rank — 사용자가 정한·밝힌 정렬 기준의 1위)만 — 후보 추천 목록(budget_search)은 화면이 후보를 골라 말하지 않음(독립 QA #904 8135681693) */
            if (D3 && D3.need && i0 >= 0 && /^(nonres_rank|region_rank)$/.test(lr.tool)) {
              const ps = String(v.rows[0]).replace(/^\s*\d+\.\s*/, '').replace(/\s*—\s*(현황|확인할 점):[^\n]*$/, '').split(/\s+—\s+/).map(x => x.trim()).filter(Boolean), nm = SAFE0(ps[0] || ''), withN = ps.slice(1).filter(x => (x.match(NUM) || []).length);
              let rest2 = withN.slice(0, 3); const mp = D3.piece && withN.find(x => x === D3.piece.trim()); if (mp && rest2.indexOf(mp) < 0) rest2 = [mp].concat(rest2.slice(0, 2));
              if (nm && rest2.length && (rest2.join(' ').match(NUM) || []).length >= 2 && (!D3.piece || mp)) paras[i0] = `${paras[i0].replace(/\s+$/, '')} 특히 1위(${nm})는 ${rest2.map(SAFE0).join(' · ')}이에요.`; } }
          /* 목적별 정리(독립 QA #904 8135217854 반례 4건 반영):
             · 갈래 수는 문장마다 센 실제 갈래(소제목만 있고 1갈래면 그 소제목 아래에 빠진 갈래만 보탬)
             · 추천 후보는 질문이 묻는 지표와 같은 값일 때만 — 갭·자기자금은 도구 gap_rank 최소, 보증금은 보증금 최저, 월세는 월세 최저, 그 밖은 금액 최저. 맞는 값이 없으면 후보 없이 확인 방법만
             · 상업용 임대료(nonres_rank kind rent·jeonse)·상가·건물·토지·공장은 실거주 대신 임대수익·시세차익 갈래 */
          const Q0 = String(t || ''), sents = String(body).split(/(?<=[.!?。])\s+|\n+/);
          const CAT = { live: /(실거주|직접\s*(살|거주)|신혼|자녀|통근|통학)[^.\n]{0,30}(라면|이라면|이면|하신다면|려면|경우|목적|분)/, save: /(예산|현금|자기\s*자금|보증금|월세|돈|비용)[^.\n]{0,20}(아끼|줄이|적게|낮추)[^.\n]{0,20}(려면|라면|경우|목적)/, inv: /(투자|임대\s*수익|수익형|시세\s*차익|개발|갭)[^.\n]{0,30}(라면|이라면|이면|하신다면|려면|경우|목적)/, other: /(라면|이라면|하신다면|려면)[^.\n]{0,30}(실거주|투자|임대|수익|개발|예산|대출|현금)/ };
          const has = { live: sents.some(x => CAT.live.test(x)), save: sents.some(x => CAT.save.test(x)), inv: sents.some(x => CAT.inv.test(x)) }, np = ['live', 'save', 'inv'].filter(k => has[k]).length + (!has.live && !has.save && !has.inv && sents.some(x => CAT.other.test(x)) ? 1 : 0);
          const ex = v.extremes && Array.isArray(v.extremes.list) ? v.extremes.list : [], pick = re => (ex.find(l => re.test(l)) || '').replace(/^[^:]+:\s*/, '');
          if (!LEAN && np < 2) {
            /* 후보 이름·값은 넣지 않음(독립 QA #904 8135681693 — 질문 지표·안전 조건을 확인하지 않은 자동 추천이 AI 결론을 뒤집던 것): 목적별 '보는 방법'만 · 위험·안전 질문은 위험 점검 갈래 ·
               nonres_rank kind rent 만 상업용(kind jeonse 는 아파트·빌라·오피스텔 전세 = 주거) · 아끼려는 값은 질문에서 '낮·적·싼·줄이·아끼' 바로 앞 낱말로 */
            const kd0 = String((lr.args || {}).kind || ''), nonh = /^(shop|building|land|factory|comm)$/.test(kd0) || (lr.tool === 'nonres_rank' && kd0 === 'rent'), L2 = [];
            const risk = /(위험|안전|떼일|깡통|반환)/.test(Q0), tg = [...Q0.matchAll(/(보증금|월세|자기\s*자금|갭|현금|금액|가격|매매가|전세금|관리비)[^.?!\n]{0,6}?(제일|가장)?\s*(낮|적|싼|저렴|줄이|아끼|덜)/g)].map(m => m[1].replace(/\s+/g, '')).pop() || '';
            if (nonh) {
              if (!has.inv) L2.push('임대수익이 목적이라면 후보마다 실제 임대료·공실을 따로 확인하고 매입가 대비 수익을 비교해 보세요.');
              if (!has.save && !has.live) L2.push('시세차익·개발이 목적이라면 용도지역·도로 조건과 주변 개발 계획을 먼저 보세요.'); }
            else {
              if (!has.live) L2.push('실거주라면 면적·통근·학교 거리와 관리비를 먼저 보세요.');
              if (!has.save && !has.inv) L2.push(risk ? '보증금을 지키는 게 먼저라면 전세가율이 높은(매매가에 가까운) 곳은 피하고, 등기부의 선순위 채권과 보증보험 가입 가능 여부를 확인해 보세요.'
                : /^(자기자금|갭|현금)$/.test(tg) ? '자기자금을 줄이려면 후보마다 매매가와 같은 평형 신규 전세의 차이를 비교하되, 전세가율이 너무 높은 곳은 보증금 반환 위험도 함께 보세요.'
                : tg === '보증금' ? '보증금을 아끼려면 같은 면적끼리 보증금을 비교하고, 그만큼 월세가 오르지 않는지도 함께 보세요.'
                : tg === '월세' ? '월세 부담을 줄이려면 같은 면적끼리 월세를 비교하고, 관리비까지 더한 실제 월 부담을 확인해 보세요.'
                : '예산을 아끼려면 같은 면적끼리 금액을 비교하고, 같은 건물 최근 거래로 시세를 확인해 보세요.'); }
            if (L2.length) { const hi = paras.findIndex(p => /목적별|상황별/.test(p)); if (hi >= 0) paras[hi] = paras[hi].replace(/\s+$/, '') + '\n' + L2.map(x => '- ' + x).join('\n'); else paras.push('**목적별로 보면**\n' + L2.map(x => '- ' + x).join('\n')); } }
          body = paras.join('\n\n'); } }
      /* 거래량 답 첫 문단 = 기간 공통 규칙(10회차 s061·l003·l053·l103 — '신고 끝난 8~10월 33건'만 쓰고 시·군·구 마지막 계약일부터 최근 3개월 거래 수를 빠뜨림):
         trade_volume 결과의 recent_n 줄(맨 위 기간·실제 날짜·거래 수)이 첫 문단에 없으면 그 줄을 한 문장으로 맨 앞에. 1년 전 비교(신고 끝난 달)는 AI 문장 그대로 뒤에 */
      { const tv = (r.results || used).find(x => x && x.tool === 'trade_volume' && x.r && x.r.ok && x.r.value && x.r.value.recent_n && x.r.value.recent_n.line);
        if (tv && !PERIOD_SAID.test(String(t || ''))) { const ln = String(tv.r.value.recent_n.line), m = /^(.*?)\s+기간별[^—]*—\s*(최근\s*\S+)\s+(\d{4}\.\d{2}\.\d{2})~((?:\d{4}\.)?\d{2}\.\d{2})\s*·\s*([\d,]+건)/.exec(ln);
          if (m) { const to = m[4].length === 5 ? m[3].slice(0, 5) + m[4] : m[4], paras = String(body).split(/\n\s*\n/), i0 = paras.findIndex(p => p.trim() && !/^\s*\|/.test(p));
            const p0v = i0 >= 0 ? paras[i0].replace(/,/g, '') : '', nV = m[5].replace(/,/g, '').replace(/건$/, '');   // 숫자 경계(ChatGPT #914 HOLD — '122건'에 '22건'이 들어 있다고 보던 것) + 같은 기간 날짜가 함께 있어야 이미 쓴 것('8~10월 22건'은 다른 기간)
            if (i0 >= 0 && !(new RegExp('(?<!\\d)' + nV + '\\s*건').test(p0v) && p0v.indexOf(m[3]) >= 0)) { paras[i0] = `${m[1].replace(/\s+·\s+/g, ' ').trim()} ${m[2]}(${m[3]}~${to} 계약) 거래는 ${m[5]}이에요. ${paras[i0].replace(/^\s+/, '')}`; body = paras.join('\n\n'); } } } }
      /* 평수 환산(10회차 c2-3·m05-3·m11-3 'N억이면 몇 평' — '계산할 수 없어요'로 끝나던 것 · ChatGPT #914 HOLD): 증명될 때만 화면이 한 문장(asst-facts pySentence — 금액 표현 하나·도구 조건 일치·AI 답에 평수나 다른 계산 없음), 아니면 AI 글 그대로 */
      { const po = PY0(results0(r)), sen = po ? po.F.pySentence(Object.assign(po, { money: po.money, body })) : '';
        if (sen) { const DENY = /(계산할\s*수\s*없|단정해\s*말씀드리기\s*어려|확인할\s*자료가\s*없|수치로\s*적지\s*않|하나로\s*정해)/;
          body = String(body).split('\n').map(l => /^\s*\|/.test(l) ? l : l.split(/(?<=[.!?])\s+/).filter(x => !DENY.test(x)).join(' ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
          body = `${sen} 실제 면적은 위치·용도지역·도로 조건에 따라 달라질 수 있어요.\n\n${body}`; } }
      /* 깡통전세 위험 신호(메인 12/26 · #612 독립 검증 18:36Z — 위험 낱말이 있는지로 판단하면 '깡통전세가 아니므로 안심하셔도 됩니다'도 통과): 도구 risk 가 있으면
         ① 위험을 부정·안심시키는 문장과 '돈이 남는다·자기자금이 안 든다' 같은 투자 매력 문장은 빼고 ② 도구 경고 문장을 늘 맨 앞에(같은 문장이 이미 있으면 한 번만) */
      { const rk = (r.results || used).map(x => x && x.r && x.r.ok !== undefined && x.r.value && x.r.value.risk).filter(Boolean)[0];
        if (rk && rk.say) {
          const NEG = /((깡통\s*전세|역전세|보증금\s*(반환|돌려))[^.!?\n]{0,30}(아니|없|안심|걱정\s*(없|마|안)|괜찮)|안심하셔도|걱정하지\s*않으셔도|걱정\s*없(어요|습니다))/;
          const ALLURE = /(자기\s*자금이?\s*(들지|필요하지)\s*않|돈이\s*남|오히려\s*(이득|돈을\s*받)|투자\s*(기회|매력|이점)이\s*(있|크|좋)|무피\s*투자|플피)/;
          body = String(body).split('\n').map(line => { if (/^\s*\|/.test(line)) return line; const ps = line.replace(/(^|[^\d])([.!?。])[ \t]+/g, '$1$2\u0001').split('\u0001'), kp = ps.filter(p => !(NEG.test(p) || ALLURE.test(p))); return kp.length === ps.length ? line : kp.join(' '); }).join('\n').replace(/\n{3,}/g, '\n\n').trim();   // 줄·표는 그대로, 문장만
          if (String(body).indexOf(rk.say) < 0) body = `**${rk.say}**\n\n` + body; } }
      /* 기준일(평가 2회차 12/26 — 답에 '기준 2026-12-26'(오늘)만 적고 자료 마지막 계약일 12.21 을 적지 않던 것): 자료 기준일(계약·실거래·자료 날짜)이 있으면 오늘 날짜뿐인 기준은 뺌 */
      /* 답 글의 '기준일은 (오늘)'(10회차 r2-3 — 자료 마지막 계약일 2026.12.23 대신 오늘 2026.12.28을 기준일로): 이번 결과에 계약일 기준(가장 최근 계약 YYYY.MM.DD)이 있으면 그 날짜로 */
      { const td = String(E.today || ''), m0 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(td);
        if (m0) { const dset = new Set(); const lastC = (() => { let best = ''; for (const x of rs) { if (!x || !x.ok) continue; let b1 = ''; const S0 = JSON.stringify([x.asOf, x.value && x.value.head, x.value && x.value.at, x.value && x.value.last]); for (const mm of S0.matchAll(/(?:가장\s*최근\s*계약|계약(?:분)?\s*까지|~)\s*(\d{4})[.\-](\d{2})[.\-](\d{2})/g)) { const v = mm[1] + mm[2] + mm[3]; if (v <= m0[1] + m0[2] + m0[3] && v > b1) b1 = v; if (v > best && v <= m0[1] + m0[2] + m0[3]) best = v; } if (b1) dset.add(b1); } return best; })();
          /* 대상마다 기준일이 다르면(ChatGPT #914 HOLD ③ 천안 12/23·양평 12/25) 한 날짜로 덮지 않음 · 세금·규정·금리 기준일 문장은 오늘 기준이 맞아 그대로 */
          if (lastC && dset.size === 1 && lastC !== m0[1] + m0[2] + m0[3]) { const ko = `${lastC.slice(0, 4)}년 ${+lastC.slice(4, 6)}월 ${+lastC.slice(6, 8)}일`, todayRe = new RegExp(`기준일(은|:)?\\s*(${m0[1]}\\s*년\\s*${+m0[2]}\\s*월\\s*${+m0[3]}\\s*일|${m0[1]}[.\\-]${m0[2]}[.\\-]${m0[3]})(이며|이고|이에요|예요)?`, 'g');
            body = String(body).replace(todayRe, (mm, p1, p2, p3, off, all) => /(세금|세율|세액|취득세|양도세|종부세|재산세|규정|법|금리|대출|공시)/.test(String(all).slice(Math.max(0, off - 40), off)) ? mm : `기준일${p1 || ''} ${ko}(자료에 들어온 가장 최근 계약일)${p3 || ''}`); } } }
      /* 지금까지 본 곳 전체를 물었는데 답에 빠진 곳이 있으면 본 목록을 그대로 덧붙임 */
      if (LEAN && ATB() && ATB().scopeSay) { const L = ATB().scopeSay(body, results); if (L.length) body = `${body}\n\n${L.join(' ')}`; }
      /* 전세가율은 갱신 계약이 섞인 전세로 낸 값(같은 건물 짝) — 한 곳만 물어도, 순위여도 밝힘 */
      if (LEAN && results.some(x => x && x.tool === 'region_lease' && x.r && x.r.ok) && /전세가율/.test(String(body)) && !/갱신/.test(String(body))) body = `${body}\n\n전세가율의 전세는 갱신 계약도 섞인 값이라, 새로 전세를 얻을 때의 비율과 다를 수 있어요.`;
      /* 아파트 순위: 어떤 평형만 견주었는지(거래가 적은 비싼 단지가 빠진 까닭)를 늘 밝힘 — 값과 순서는 순위 계산(asst-rank) 그대로 */
      if (LEAN && results.some(x => x && x.tool === 'region_rank' && x.r && x.r.ok && /2건 이상/.test(JSON.stringify([x.r.value, x.r.basis, x.r.tbl]))) && !/2건\s*이상/.test(String(body))) body = `${body}\n\n최근 6개월에 2건 이상 거래된 평형만 견준 순위예요. 1건만 거래된 더 비싸거나 싼 집은 빠져 있을 수 있어요.`;
      if (LEAN && ACON.seenAll(t, placesIn(t).length > 0) && HIST.length > 1) { const P = PTS(), bz = String(body).replace(/[\s,*]/g, ''), un = [...new Map(P.filter(p => p.ok && p.name).map(p => [p.place, p])).values()].filter(p => !p.names.some(w => String(body).indexOf(w) >= 0)).concat(HIST.filter(h => { const M = String(h.say).replace(/[\s,*]/g, '').match(/(?:\d+억(?:\d+만)?|\d+만)원/g) || []; return M.length && !M.some(m => bz.indexOf(m) >= 0); })) /* 같은 동네라도 종류·계산이 다르면 따로 본 것 — 값으로 봄 */; if (un.length) body = `${body}\n\n지금까지 본 값이에요.\n${HIST.map(h => `- ${h.label}: ${h.say}`).join('\n')}`; }
      /* 여러 숫자 가운데 골라 계산했거나, 말하지 않은 금액을 앞 자료에서 가져왔거나, 값을 바꿨을 때만: 무엇으로 계산했는지 한 문장 */
      if (LEAN) { const R = uniq(results.filter(x => x && x.r && Array.isArray(x.r.read_as)).flatMap(x => x.r.read_as)).slice(0, 3); if (R.length) body = `${R.join(' ')}\n\n${body}`; if (NEXTP) LASTP = NEXTP; }
      /* 말한 곳·종류와 실제 조회가 다르거나 끝내 조회하지 못한 것은 프로그램이 한 줄로 밝힘(AI 가 빠뜨려도 남게) */
      if (LEAN) { const L = uniq(results.filter(x => x && x.r && x.r.ok && inWant(x)).map(x => (/만의 값은 이 자료에 없/.test(String(x.r.scope_show || '')) && results.some(z => z !== x && z && z.r && z.r.ok && (z.args || {}).dong) ? '' : x.r.scope_show) || (x.r.place && /·/.test(String((x.r.place.args || {}).dong || '').replace(/,/g, '·')) ? String(x.r.place.note || '').split(' — 근거')[0] + '.' : ''))).concat(pendingLook(results.concat(used.filter(x => x.fill))).filter(z => z.st !== 'wait').slice(0, 2).map(z => `${SAFE0(z.say) || '이 조건'} ${z.st === 'name' && /^(budget_search|home_search|nonres_rank)$/.test(z.tool) ? '조건에 모두 맞는 것은 이번에 찾지 못했어요' : '자료는 이번에 확인하지 못했어요'}. 거래가 없다는 뜻은 아니에요.`)).filter(x => x && String(body).indexOf(x) < 0); if (L.length) body = `${body}\n\n${uniq(L).slice(0, 3).map(x => `※ ${x}`).join('\n')}`; }
      const asOf0 = uniq([].concat(...rs.filter(x => x.ok).map(x => [].concat(x.asOf || [])))).map(String), today0 = String(E.today || ''), isToday = x => { const y = x.replace(/[^\d]/g, ''); return !!today0 && (y === today0.replace(/-/g, '') || /^(기준\s*)?\d{4}-\d{2}-\d{2}(\s*기준)?$/.test(x.trim()) && x.indexOf(today0) >= 0); };
      const asOf = (asOf0.some(x => /(계약|실거래|자료\s|공시|발표|분기)/.test(x)) ? asOf0.filter(x => !isToday(x)) : asOf0).slice(0, 4);
      /* 묻지 않은 주제의 근거는 붙이지 않음(ChatGPT HOLD #333 — '오피스텔 월세 5% 수익'에 임대료 5% 증액 상한 법 조문이 근거로 붙던 것) */
      const RAISE_Q = /(올려|올리|인상|증액|갱신|재계약|5%\s*(상한|이내|까지만)|더\s*받을\s*수)/.test(String(t || '')), offTopic = s => !RAISE_Q && /(주택임대차보호법\s*(제7조|시행령\s*제8조)|차임\s*등의\s*증감|증액청구)/.test(String(s.t || ''));
      const src = []; rs.forEach(x => (x.ok && x.src || []).forEach(s => { if (s && s.t && !offTopic(s) && !src.some(y => y.t === s.t)) src.push(s); }));
      const links = []; rs.forEach(x => ((x.ok && (x.links || (x.value && x.value.links))) || []).forEach(l => { if (l && l.href && !links.some(y => y.href === l.href) && links.length < 4) links.push(l); }));
      { const c0 = ctxOf(results), rg = (results || []).map(x => x && x.args && typeof x.args.region === 'string' ? x.args.region : '').filter(Boolean).pop();
        if (rg) talkRegion = rg.replace(/\d+\s*-\s*\d+|\d+\s*(번지|호)/g, '○').slice(0, 40);
        /* 직전 두 답의 자료 + 대화 지역(20턴 대화에서 앞 지역을 잃던 것 — 4차 M3-L20-2 '오피스텔은?') */
        candPut(results); if (LEAN) { histPut(results); used.forEach(x => { if (x && !x.auto) { let f = null; try { f = ACON.refOf(x, MONEY); } catch (e) { f = null; } if (f) REFS = REFS.concat([f]).slice(-12); } }); const TB = ATB(); if (TB && TB.points) HPT = HPT.concat(TB.points(used, condX).filter(p => p.ok)).slice(-12); HRES = HRES.concat(used.filter(x => x && x.r && x.r.ok && !x.r.dup && x.r.tradeTables).map(x => ({ tool: x.tool, args: x.args, r: { ok: true, value: { last: (x.r.value || {}).last }, tradeTables: x.r.tradeTables } }))).slice(-10); }
        { const rk = (results || []).filter(x => x && x.r && x.r.ok && /^(nonres_rank|region_rank)$/.test(x.tool) && x.r.value && Array.isArray(x.r.value.rows) && x.r.value.rows.length).pop();
          if (rk) LASTRANK = rk.r.value.rows.slice(0, 10).map(l => mask(String(l)).replace(/(산\s*)?\d+\s*-\s*\d+|(산\s*)?\d+\s*(번지|호)|\d{3,4}\s*호/g, '○').replace(/\s*—\s*(현황|확인할 점):[^\n]*$/, '').slice(0, 160));
          else if ((results || []).some(x => x && x.tool === 'budget_search' && x.r && x.r.ok)) LASTRANK = []; }
        last = { key: keyOf(body).slice(0, 40), ctx: [talkRegion ? `대화 지역(가장 최근 도구 지역): ${talkRegion}` : '', candLine(), c0, last && last.ctx0 ? '[그 전 답] ' + last.ctx0 : ''].filter(Boolean).join('\n').slice(0, 2400), ctx0: c0.slice(0, 700) }; }
      const msg = { who: 'bot', hy: { kind: 'ai', v2: 1, t: body, links, asOf, src: src.slice(0, 4), tools: results.map(x => x && x.tool).filter(Boolean).slice(0, 12) } };
      await views(msg, results.filter(inWant), t, Object.assign({}, EV, { body0, metaShown: SHOWN && SHOWN.length ? SHOWN : SHOWN0 && !SHOWN0.length ? SHOWN0 : null, metaNo: MT && MT.drop, lastU: uAll.length ? uAll[uAll.length - 1] : '', ctxAll: uAll.slice(-6).join('\n'), lastB: (turns.filter(x => x.r === 'b').pop() || {}).t || '' })).catch(() => null);
      /* 기간 하나(공통 규칙 14-1-2 · P0 s041 12/27): 화면에서 뺀 표(시세 질문의 순위표 등)의 기준 줄 '최근 1년 2025.12.01~'이 보이는 표의 '최근 3개월 2026.08.24~'와 함께 나와
         한 답에 기간이 둘로 보이던 것 — 뺀 표 도구의 asOf 는 빼고, 남는 기준 줄이 있을 때만(기준 줄이 통째로 사라지지 않게) */
      { const dt = msg.hy._dropT || []; delete msg.hy._dropT;
        if (dt.length && Array.isArray(msg.hy.asOf) && msg.hy.asOf.length) { const keep = new Set([].concat(...(results || []).filter(x => x && x.r && x.r.ok && dt.indexOf(x.tool) < 0).map(x => [].concat(x.r.asOf || []))).map(String));
          const k2 = msg.hy.asOf.filter(a => keep.has(String(a))); if (k2.length) msg.hy.asOf = k2; } }
      { const V = AVW(); if (V && V.v1extras) { try { V.v1extras(msg, results, t); } catch (e) {} } }
      if (AREQ && msg.hy.tradeTables && !(PK && PK.meta)) msg.hy.tradeTables = AREQ.areaTables(results.filter(inWant), msg.hy.tradeTables, t);   // 두 면적 비교는 두 표 모두(#934)
      /* 비교 문장 = 표(#612 ChatGPT 12/26 g03 '목련마을SK가 면적이 가장 넓다' — 표에는 SK-VIEW 가 더 넓음): 표의 같은 칸으로 확인해 틀린 '가장·제일' 문장만 뺌(숫자·표는 그대로) · %p 의심 문장은 기록 */
      let supBad = [], ppSus = [];
      { const AS = root.JDJ_ASTYLE || (typeof require === 'function' ? (() => { try { return require('./asst-style.js'); } catch (e) { return null; } })() : null);
        if (AS && AS.supCheck) { try { [msg.hy.tbl, msg.hy.tbl2].filter(Boolean).forEach(tb => { supBad = supBad.concat(AS.supCheck(msg.hy.t, tb)); });
          if (supBad.length) { let tx = String(msg.hy.t || ''); supBad.forEach(b => { tx = tx.replace(b.s, ''); }); msg.hy.t = tx.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); }
          ppSus = AS.ppCheck ? AS.ppCheck(msg.hy.t) : []; } catch (e) {} } }   // v1 에만 있던 답 다듬기(참고 칸·단지 비교 표·매도가별 양도세 표·필지 질문·근처 단지 링크)
      /* 답 끝 바로가기(대표 12/26 — 모든 답에 주제 맞는 화면 단추, 지역·단지·면적을 주소에): 도구가 준 링크 뒤에 같은 주제 화면 */
      { const V = AVW(), sc = V && V.shortcuts ? V.shortcuts(results, t, Object.assign({}, E, { ctxU: uAll.slice(-2).join('\n'), ctxAll: uAll.join('\n'), metaNo: MT && MT.drop })) : []; const L0 = Array.isArray(msg.hy.links) ? msg.hy.links : [];
        msg.hy.links = L0.concat(sc.filter(l => !L0.some(y => String(y.href).split('#')[0] === String(l.href).split('#')[0]))).slice(0, 6);
        /* 재건축·재개발 답은 핵심 단추만(대표 12/28 16:36 — 단추 11개): 바로가기 2개 + 이어 묻기 3개 */
        if ((results || []).some(x => x && x.r && x.r.ok && /^(redev_pick|redev_value|redev_zone)$/.test(x.tool))) { msg.hy.links = msg.hy.links.slice(0, 2); if (Array.isArray(msg.hy.quick)) msg.hy.quick = msg.hy.quick.slice(0, 3); } }
      { const V = AVW(); if (V && V.docAsk) { try { V.docAsk(msg, t, { u: uAll.length ? uAll[uAll.length - 1] : '', b: (lastBot || {}).t || '', attach: MT ? MT.attach : undefined }); } catch (e) {} } }   // 등기부·계약서 분석 의도 → [올리기] 단추 + 📎 안내(v1·v2 공용 asst-view)
      /* '이렇게 이해했어요' 조건 줄 + [조건 직접 입력해서 찾기](대표 12/16 21:29 · 12/26 09:38 '조건마다 누르면 고칠 수 있게' — v1 에만 있던 것을 공용 asst-view condOf 로): 사용자 말에 있는 값만 */
      { const V = AVW(); if (V && V.condOf && V.saidArgs) { try { const texts = [t].concat(uAll.slice(-6).reverse()), used = (results || []).filter(x => x && x.tool && x.r && x.r.ok).map(x => ({ tool: x.tool, args: V.saidArgs(x.tool, x.args || {}, texts) }));
        const cd = V.condOf(used, { t, E, links: msg.hy.links || [] }); if (cd && cd.href) { if (LEAN && results.some(x => x && ACON.SLOTS[x.tool])) cd.sum = []; msg.hy.cond = cd; } } catch (e) {} } }   // 도구 표·기간 접기·단추·최근 거래 표·그래프(v1 과 같은 렌더러 — 기간표 #606)
      /* 먼저 보여 주고 나머지는 같은 화면에 이어 붙이기(대표 12/25 '10개 정도 먼저 보여주고 나머지는 불러오게'): 후보 찾기가 시간 안에 다 못 불러온 지역(pending_n)이 있으면
         답은 먼저 보여 주고, 화면이 hy.later() 를 불러 나머지 자료까지 넣은 같은 도구 결과로 표를 바꿈(같은 인자·같은 함수 — 파일은 이미 뒤에서 불러오는 중이라 캐시).
         다음 턴 자료(ctx)도 새 결과로 바꿈. AI 를 다시 부르지 않음(비용 0) — 글은 처음 확인한 자료 기준이라고 밝힘 */
      { const px = (results || []).filter(x => x && x.tool === 'budget_search' && x.r && x.r.value && +x.r.value.pending_n > 0).pop();
        if (px && T.TOOLS.budget_search && typeof T.TOOLS.budget_search.run === 'function') {
          const WAIT = '\n\n_나머지 지역 자료를 불러오는 중이에요 — 다 불러오면 아래 표를 자동으로 고쳐 드려요._';
          msg.hy.t += WAIT; msg.hy.later_wait = 1;
          msg.hy.later = async () => {
            let r2 = null; try { r2 = await T.TOOLS.budget_search.run(Object.assign({}, px.args, { wait_ms: o.laterMs || 90000 }), EV); } catch (e) { r2 = null; }
            const v2 = r2 && r2.value; if (!v2) return { t: msg.hy.t.replace(WAIT, '\n\n_나머지 지역 자료를 불러오지 못했어요 — 같은 질문을 다시 보내 주시면 다시 불러와요._') };
            const left = +v2.pending_n || 0, n0 = (px.r.value.items || []).length, n1 = (v2.items || []).length;
            px.r = Object.assign({ tool: 'budget_search' }, r2);
            candPut([px]); const c1 = ctxOf(results); if (last) last = Object.assign({}, last, { ctx: [talkRegion ? `대화 지역(가장 최근 도구 지역): ${talkRegion}` : '', candLine(), c1].filter(Boolean).join('\n').slice(0, 2400), ctx0: c1.slice(0, 700) });
            const note = left ? `\n\n_자료를 더 불러와 표를 고쳤어요(아직 ${left}곳은 불러오는 중 — 같은 질문을 다시 보내 주시면 모두 넣어요). 위 글은 처음 확인한 자료 기준이에요._`
              : `\n\n_나머지 지역 자료까지 모두 불러와 아래 표를 다시 정리했어요(후보 ${r2.ok ? v2.total : 0}곳${n1 !== n0 ? (n0 ? ` · 표 ${n0} → ${n1}곳` : ` · 표 ${n1}곳`) : ''}). 위 글은 처음 확인한 자료 기준이에요._`;
            return { t: msg.hy.t.replace(WAIT, note), tbl: r2.ok && r2.tbl && Array.isArray(r2.tbl.rows) && r2.tbl.rows.length ? Object.assign({}, r2.tbl) : undefined, quick: r2.ok && Array.isArray(r2.quick) && r2.quick.length ? r2.quick.slice(0, 7) : undefined };
          };
        } }
      /* 이어 묻기·바로가기 단추 합쳐 최대 5개(12/28 새 판정 기준 — 10회차 35턴이 단추 6~7개로 즉시 실패): ① 결론 종류와 안 맞는 단추(예: 오피스텔 답에 '토지 가격')는 뺌
         ② 서류 올리기(^attach) → 이어 묻기 최대 3개 → 바로가기 순으로 5개까지(바로가기가 적으면 이어 묻기를 더) */
      { const L = Array.isArray(msg.hy.links) ? msg.hy.links : [], Q = Array.isArray(msg.hy.quick) ? msg.hy.quick : [];
        const AS6 = root.JDJ_ASTYLE || (typeof require === 'function' ? (() => { try { return require('./asst-style.js'); } catch (e) { return null; } })() : null), KI6 = AS6 && AS6.kindInfo ? AS6.kindInfo(t, results, uAll.join('\n'), MT && MT.drop) : { k: '', neg: new Set() }, ak = K2T[KI6.k] || '';   // 종류 근거는 단추를 만들 때와 같은 한 곳
        const OKT = { bldg: ['bldg', 'comm', 'land'], comm: ['comm', 'bldg'], land: ['land'], apt: ['apt'], offi: ['offi'], villa: ['villa'], house: ['house', 'land'], factory: ['factory', 'land', 'bldg'] }[ak] || null;
        const fit = lab => { if (!OKT && !KI6.neg.size) return true; const ks = TYPE_W.filter(([re]) => new RegExp(re.source).test(String(lab || ''))).map(([, k]) => k); if (ks.some(k => KI6.neg.has(NG[k]))) return false; return !OKT || !ks.length || ks.some(k => OKT.indexOf(k) >= 0); };   // 사용자가 거절한 종류의 단추도 뺌
        const Lf = L.filter(l => fit(l && l.t)), Qf = Q.filter(q => q && (q[0] === '^attach' || fit(q[1])));
        const att = Qf.filter(q => q[0] === '^attach'), qq = Qf.filter(q => q[0] !== '^attach'), MAX = 5;
        const nQ = Math.min(qq.length, Math.max(3, MAX - att.length - Lf.length)), q1 = att.concat(qq.slice(0, Math.max(0, Math.min(nQ, MAX - att.length))));
        const l1 = Lf.slice(0, Math.max(0, MAX - q1.length));
        if (Array.isArray(msg.hy.links)) msg.hy.links = l1; if (Array.isArray(msg.hy.quick)) msg.hy.quick = q1; }
      return { msgs: [msg], hst: hst || null, trace: { v2: 1, chat: 1, live: true, supBad: supBad.length ? supBad.map(b => `${b.said}≠${b.best}(${b.col})`) : undefined, ppSus: ppSus.length ? ppSus.length : undefined, won: r.won, tier: r.tier, model: r.model, rounds: r.rounds, dropped: r.dropped, fixed: r.fixed, tools: results.map(x => x.tool), res: results.map(x => ({ tool: x.tool, args: x.args, r: x.r, ok: !!(x.r && x.r.ok), why: x.r && x.r.why })), lat: r.lat, v2try: tries.length ? tries : undefined } };
    }
    return { handle, contract, tidy };
  }
  const API = { create, contract, tidy, denyStrip, mask, NEED, ROUGH };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_ASST_V2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
