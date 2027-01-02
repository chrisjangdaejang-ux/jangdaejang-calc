/* 조건 계약(대표 12/30 01:20 — '질문과 문맥 이해는 외부 AI, 집예보는 정확한 데이터·계산')
   무엇을 물었는지·어느 도구로 답할지는 AI 가 정함. 여기서는 조회 직전에 '사용자가 말한 조건'과 '조회 칸'이 같은지만 맞춤:
     · 사용자 말에서 수+단위(면적·기간)·거래 종류·지역 이름을 읽어 지금 유효한 조건표를 만듦(state) — 조건마다 가장 최근 말이 이김
     · 이어 묻는 말이면 말하지 않은 조건은 그대로 이어지고, 말한 조건만 바뀜. 지역과 종류를 모두 새로 말한 질문은 새 질문(앞 조건을 놓음). 되물은 답이면 언제나 앞 질문에 이어짐
     · AI 가 칸을 비우거나 다른 값을 넣어도 조건표대로 조회(근거를 적어 내게 하지 않음 — 빠뜨리거나 옛말을 적으면 틈이 생겼음, #982)
     · 지역은 바꿔 넣지 않음: 말한 곳과 다르거나 여러 곳이면 조회하지 않고 돌려주거나 묻게 함
   표현별 규칙이 아니라 조건 네 가지에 같은 함수 — 전국 모든 지역·모든 유형에 같음. 면적 읽기는 화면 검색과 같은 asst-req areasOf */
(function (root) {
  'use strict';
  const PLACE = { type: 'string', enum: ['now', 'before', 'here', 'wider', 'none'], description: '지역의 출처(뜻은 <조건 출처>)' };
  const SAID = { type: 'string', description: '그 이름이 적힌 사용자 말 그대로' };
  const PYN = { type: 'integer', minimum: 5, maximum: 150, description: "아파트 'N평·N평형'처럼 평수를 하나로 말했을 때 그 N(34평 → 34). 'N평대'는 pyeong" };
  const AREA = ['area', 'area_min', 'area_over', 'area_max', 'area_under'];
  const textOf = a => (typeof a.region === 'string' && a.region ? [a.region, typeof a.dong === 'string' ? a.dong : ''].join(' ') : typeof a.q === 'string' ? a.q : '').trim();
  /* 도구 역할(값을 내는 도구와 순위·분위기 도구를 구분) — 낱말 규칙으로 도구를 바꾸거나 화면이 다른 자료를 덧붙이는 대신, AI 가 고를 때 알 수 있게 한 줄씩 */
  const ROLE = { lease_calc: '【역할】 전세·월세 바꾸기와 보증금 안전만. 대출 이자·월 상환액은 loan_payment.', public_stats: '【역할】 통계만. 상가를 궁금해하거나 시세·거래를 물으면 area_trades(kind shop, 그 동)를 먼저 부르고, 이 도구는 가게 수·개업 수를 물었을 때.', area_trades: '【역할】 지역의 가격 수준(시세·얼마)을 답하는 기본 도구 — 모든 부동산 종류. 대표값(가운데값)·건수·기간이 여기에만 함께 있음.',
    nonres_rank: '【역할】 어디가 높고 낮은지 비교·순위만. 지역 대표값(시세)은 없음 — 가격 수준을 물으면 area_trades 도 부르세요. shop 은 사무실·숙박 포함 — 가게만은 area_trades(order high, use 근린생활).',
    oneroom_rent: '【역할】 원룸(33㎡ 이하)·투룸만. 원룸이라고 하지 않은 빌라·오피스텔 월세는 area_trades(deal rent).',
    region_lease: '【역할】 아파트·빌라·오피스텔·단독의 전세가율·수익률 통계. mode rank 는 전세가율 순서만 — 수익률 순위는 없음. 땅·상가·공장은 없음.',
    price_trend: '【역할】 아파트만, 시·군·구까지만. 동의 오름·내림은 area_trades(dong)의 1년 전 비교(yoy)로.',
    calc_card: '【역할】 대출 계산은 하지 않음 — 월 상환액 loan_payment · 집값으로 한도 loan_limit · 상가·땅 대출 comm_loan · 소득으로 집값 afford.',
    market_lookup: '【역할】 지역 전체 시세 요약. 평형·면적을 가려 찾지 못함 — 면적 조건이 있으면 area_trades.',
    market_temp: '【역할】 거래 분위기 지표만. 가격 금액이 없음 — 가격 수준을 물으면 area_trades 도 부르세요.' };
  const hasPlace = p => !!(p && (p.region || p.q));
  const flat = s => String(s || '').replace(/[\s·,."'‘’“”()\[\]]/g, '');
  /* 이번 말이 가리키는 곳(#982). 말 전체가 아니라 '곳을 가리키는 말' 하나하나를 읽고, 달라는 곳인지 빼라는 곳인지도 그 말 바로 뒤에서만 봄
     — '전세는 필요 없고 처음 말한 동네'의 '필요 없고'는 전세의 것. '다시·비교·각각·이전'만으로는 곳을 가리키지 않음.
     G = 대화에 나온 곳(최근 것부터). → { ok: Set(달라는 곳의 차례), cmp: 견줌 } · { ask: 1 } 어느 곳인지 알 수 없음 · null 가리키는 말 없음(지금 이야기하는 곳) */
  const PN = '(?:곳|동네|지역|데(?!이터|다|서))', SAY = '(?:말한|말했던|말씀드린|말하는|본|봤던|보는|보던|물은|물어본|물어봤던|얘기한|얘기했던|얘기하는|이야기한|이야기했던|이야기하는|조회한|찾아본|찾던|보여\\s*준|알려\\s*준)', END = `\\s*(?:그\\s*)?${PN}`;
  const REFS = [['first', `(?:맨\\s*)?(?:처음|애초)에?\\s*(?:${SAY})?${END}|원래\\s*${SAY}${END}`], ['last', `(?:지금|현재|최근|마지막|나중|방금)(?:에|의|으로)?\\s*(?:${SAY})?${END}`], ['set', `(?:지금까지|앞에서|아까)\\s*(?:말한|본|물은|물어본)\\s*(?:곳|동네|지역|데|것)(?:들|\\s*(?:모두|전부|다|중|가운데))`], ['prev', `(?:아까|먼저|이전에?|전에|앞에서?|앞서|예전에|직전에?)\\s*${SAY}${END}|(?:바로\\s*전|이전|직전|앞)${END}`], ['many', '(?:두|세|네|양|여러|모든)\\s*(?:곳|군데|동네|지역)']].map(([k, r]) => [k, new RegExp(r, 'g')]);
  const TWO = /둘\s*(?:중|다|을|이|은|의|만)|어느\s*(?:동네|지역)\S{0,2}\s*더|어디가\s*더/g, WITH = /^\s*(?:보다|랑|이랑|와|과|하고|도|에\s*비해|대비)/;
  /* 곳을 가리킨 말의 뒤를 읽어 그 곳을 빼라는 말인지: 바로 뒤 도움말('은·랑·과는'…)과 '비교·견주기·보기·조회' 같은 풀이말만 지나 부정에 닿으면 그 곳의 것('처음 말한 동네와 비교하지 말고').
     그 사이에 거래·종류·기간 같은 다른 이름씨가 있으면 부정은 그것의 것('처음 말한 동네 전세 말고 매매') */
  const NEG = /^(?:말고|말아|말자|말|마|마세요|마요|않\S*|안|빼|빼고|빼면|빼줘|뺀|뺄|제외\S*|제하고|대신|아니\S*|아닌|됐고|됐어\S*|무시\S*|생략\S*|건너\S*|잊\S*|없이|없\S*|관심\s*없\S*)$/, VIA = /^(?:은|는|이|가|을|를|도|만|의|와|과|랑|이랑|하고|보다|와는|과는|랑은|이랑은|하고는|보다는|쪽|쪽은|에|에는|까지|까지는|비교\S*|견주\S*|견줄|대조\S*|보\S*|볼|봐|봤\S*|조회\S*|찾\S*|알려\S*|보여\S*|주지|줄|넣\S*|포함\S*|섞\S*|같이|함께|굳이|이제|더|더는|더이상|이상|필요|필요가|필요는|궁금하지|관심|관심이|다시|다)$/;
  const isOut = tail => { const W = String(tail || '').split(/[,.!?\n]/)[0].replace(/^([은는이가을를도만의와과랑]|이랑|하고|보다|에서|에)+(?=\s|$)/, ' ').replace(/(지)(말|마|않)/g, '$1 $2').trim().split(/\s+/).filter(Boolean); for (let i = 0; i < W.length && i < 8; i++) { const w = W[i].replace(/^(?:은|는|을|를|이|가|와|과|랑|만|도)(?=(?:말고|빼|제외|대신))/, ''); if (NEG.test(w)) return true; if (!VIA.test(w)) return false; } return false; };
  function placeWant(x, n, o) { const s = String(x || ''), R = [], used = [];
    const put = (k, m) => { const at = m.index, end = at + m[0].length; if (used.some(u => at < u[1] && end > u[0])) return; used.push([at, end]); const tail = s.slice(end); R.push({ k, at, out: isOut(tail), with: WITH.test(tail), w: m[0], one: /중$/.test(m[0]) || /^\s*(?:중|가운데)/.test(tail) }); };
    REFS.forEach(([k, re]) => { for (const m of s.matchAll(re)) put(k, m); });
    /* '둘 중·어디가 더'는 곳을 적지 않은 말이라, 같은 말에 견줄 다른 것(기간·면적·거래·종류)이나 한 동네 안이라는 말이 있으면 곳의 견줌으로 보지 않음 */
    if (!/\d|(?:그|이|저)\s*(?:동네|지역|곳)|거기|여기|에서|단지|평|면적|기간|올해|작년/.test(s) && !periodTok(s).length && dealTok(s.replace(/전세가?율/g, '')).length < 2 && !(o.kinds && o.kinds(s).length > 1)) for (const m of s.matchAll(TWO)) put('two', m);
    if (!R.length) return null;
    const NUM = { 두: 2, 양: 2, 세: 3, 네: 4 }, idx = r => { if (r.k === 'last') return [0]; if (r.k === 'first') return [n - 1]; if (r.k === 'prev') return n === 2 ? [1] : /직전|바로\s*전/.test(r.w) && n > 1 ? [1] : null; const c = r.k === 'two' ? 2 : r.k === 'set' ? n : NUM[r.w[0]] || n; return Array.from({ length: Math.min(c, n) }, (_, i) => i); };
    const isSet = r => /^(many|two|set)$/.test(r.k), one = R.filter(r => !isSet(r)), inc = one.filter(r => !r.out), out = one.filter(r => r.out), sets = R.filter(r => isSet(r) && !r.out), ok = new Set(); let ask = 0;
    /* 한 곳을 콕 집었으면 그곳(여러 곳을 말한 부분은 고를 범위일 뿐), 아니면 말한 여러 곳 */
    if (inc.length) { inc.forEach(r => { const L = idx(r); if (!L) ask = 1; else L.forEach(i => ok.add(i)); if (r.with) ok.add(0); }); if (sets.some(r => !r.one)) sets.forEach(r => idx(r).forEach(i => ok.add(i))); }
    else if (sets.length) { if (sets.some(r => r.one && /하나|한\s*곳|한\s*군데/.test(s))) ask = 1; sets.forEach(r => idx(r).forEach(i => ok.add(i))); }
    else if (one.length && !R.some(r => isSet(r))) ok.add(0); else ask = 1;
    out.forEach(r => { const L = idx(r); if (!L) ask = 1; else L.forEach(i => ok.delete(i)); });
    return ask || !ok.size ? { ask: 1 } : { ok, cmp: ok.size > 1 }; }
  /** 지금까지 본 자료 전체를 견주거나 정리해 달라는 말 — 새로 조회할 것이 아니라 본 목록으로 답함 */
  /** 지금까지 본 것 전체를 묻는 말인지. '정리해 줘'는 새 지역(hasPlace)이나 종류·시세를 함께 말하지 않았을 때만('부산 아파트 시세 정리해줘'는 새 질문) */
  const seenAll = (x, hasPlace) => { const s = String(x || ''); return /(?:지금까지|여태|앞에서|아까)[^.?!]{0,6}(?:본|말한|물은|물어본|나온)\s*(?:곳|동네|지역|데|것|거)/.test(s) || (!hasPlace && /(?:정리|요약)\s*(?:한\s*번\s*|좀\s*|만\s*)*(?:해|부탁)/.test(s) && !/\d|[가-힣]{2,}(?:동|구|시|군)\s|아파트|빌라|오피스텔|상가|건물|빌딩|땅|토지|공장|단독|다가구|시세|실거래|매매|전세|월세|세금|취득세|양도세|대출|청약/.test(s)); };
  /* 개인 조건으로 계산하는 도구(이 계약의 대상이 아님 — 기존 확인을 그대로 받음) */
  const PERSONAL = /^(chungyak|loan_payment|loan_limit|jeonse_loan|comm_loan|refi_calc|afford|switch_funds|switch_recommend|calc_card|lease_calc|deal_calc|hug_check|kkang_prob|closing_costs|sell_settle|sell_order|house_count|family_transfer|taxrule_calc|cy_rules|cy_special)$|_tax$/;
  const AREA_KINDS = { apt: 1, villa: 1, offi: 1, house: 1, shop: 1, building: 1, land: 1, factory: 1 };
  /* ---------- 계산에 쓰는 돈·금리·기간 ----------
     계산 칸(원금·금리·기간)에 AI 가 숫자를 바로 넣으면 '상가 매매 3억'이 원금이 되고 카드 금리가 주담대 금리가 될 수 있음. 그래서 계산 칸을 없애고, AI 는 사용자가 말한 숫자를 대상(집·새 대출·이미 있는 대출·나)마다
     나눠 적기만 함(things). 어느 숫자를 계산에 쓰는지는 프로그램이 대상의 종류로 정함 — 상가의 3억은 집 칸에, 새 대출의 금액은 비어 있게 되어 계산 대신 한 번 묻게 됨. 분명하지 않은 숫자는 unsure 에.
     프로그램이 보는 것: 그 숫자가 사용자 말(또는 앞 조회의 돈 칸)에 정말 있는지 · 한 번 말한 숫자를 두 대상에 적지 않았는지. 사용자 글의 낱말로 뜻을 짐작하지 않음.
     (문장 전체 인용·다른 문장 확인 같은 글 모양 검사는 없앰 — 1/2 실제 AI 339턴: 계산 56턴 가운데 11턴이 끝내 계산하지 못했고, 그 검사가 막은 호출은 대부분 바르게 읽은 것이었음) */
  const TYPES = ['home', 'new_loan', 'old_loan', 'me'], num = d => ({ type: 'number', description: d });
  const THINGS = { type: 'array', description: '사용자가 말한 숫자를 대상마다 나눠 적기(이번 계산에 안 쓰는 카드·할부·기존 대출도 모두). 말하지 않은 칸은 비움 — 빌릴 금액을 말하지 않았으면 new_loan 의 amount 를 비우고 집값을 넣지 않기',
    items: { type: 'object', properties: { what: { type: 'string', description: '사용자가 부른 이름(상가, 주택담보대출, 신용카드)' }, type: { type: 'string', enum: TYPES, description: 'home 사거나 빌리는 집·상가·땅 · new_loan 새로 빌릴 대출 · old_loan 이미 있는 대출·카드·할부 · me 나(내 돈·소득)' },
      amount: num('만 원 — home 매매가 · new_loan 빌릴 돈 · old_loan 남은 잔액 · me 내 돈'), budget: num('me 예산(만 원)'), deposit: num('home 보증금'), rent: num('home 월세'), rate: num('그 대출·카드의 금리 %'), years: num('그 대출·할부의 기간(년)'), pay: num('old_loan 을 갚는 돈 · new_loan 에 한 달 감당할 돈'), income: num('me 소득'), per: { type: 'string', enum: ['month', 'year'], description: 'pay·income 이 한 달치인지 1년치인지' } }, required: ['what', 'type'] } };
  const UNSURE = { type: 'string', description: '무슨 숫자인지 분명하지 않은 사용자 말 그대로(오타·모호한 금액). 짐작해 칸에 넣지 말고 여기에. 없으면 빈 글자' }, USE = { type: 'string', description: '대출이나 집이 여럿일 때 계산할 것의 what' },
    ASKED = { type: 'string', description: '이번 질문에서 이 계산을 물은(또는 내가 되물은 것에 답한) 사용자 글자 그대로. 이번 질문이 이 계산을 묻지 않으면 이 도구를 부르지 않기' };
  /* 켠 상태의 계산 도구 설명(원래 설명은 숨긴 칸 이름 principal·price 를 넣으라고 함) */
  const IN = ' 금액·금리·기간·소득은 things 에만 적고, 어느 것을 계산에 쓰는지는 프로그램이 정함. 값을 말하지 않았으면 비움.', CALC_D = { loan_payment: '대출 하나의 한 달 상환액·총이자(집·상가·땅·전세대출 모두). 금리·기간을 말하지 않으면 연 4%·30년으로 보고 밝힘. type eq 원리금균등·pr 원금균등·bl 이자만. 금리가 오르면 얼마나 느는지도 이 도구를 금리를 바꿔 다시.', loan_limit: '집값으로 주택담보대출을 얼마까지 받을 수 있는지(아파트·빌라·단독). code 는 말한 지역. 상가·땅·오피스텔은 comm_loan.', afford: '집값을 모를 때 소득·내 돈으로 살 수 있는 집값과 빌릴 원금. 한 달에 감당할 돈만 말했으면 new_loan 의 pay 에 적어 빌릴 수 있는 원금을 셈함(지역 없이 됨).', comm_loan: '상가·건물·토지·오피스텔·공장 담보대출의 일반 범위(매매가의 70% 상한). 월 상환액은 이 도구 뒤에 loan_payment. 답은 일반 범위로 말하고 정확한 한도는 은행 심사라고 밝힘.', refi_calc: '대출 갈아타기 손익. 지금 대출은 old_loan, 갈아탈 대출은 new_loan 에. elapsed 는 받은 지 몇 개월.', jeonse_loan: '전세대출을 얼마까지 받을 수 있는지 보증기관 3곳 비교. 보증금은 home 의 deposit, gu 는 집이 있는 시·군·구(수도권인지는 프로그램이 정함). 월 이자는 loan_payment(type bl).' };
  /* 도구마다 프로그램이 채우는 칸(AI 에게는 보이지 않음) */
  const SLOTS = { loan_payment: ['principal', 'rate', 'years', 'years_free'], loan_limit: ['price', 'income', 'debt', 'rate'], comm_loan: ['price', 'rent_month', 'rate'], afford: ['income', 'cash', 'debt_pay', 'rate'], refi_calc: ['balance', 'cur_rate', 'new_rate', 'years'], jeonse_loan: ['deposit', 'income', 'rate'], acq_tax: ['price'], closing_costs: ['price', 'jeonse'] };
  const near = (x, y) => Math.abs(+x - +y) <= Math.max(0.5, Math.abs(+y) * 1e-6), koM = v => { const m = Math.round(+v || 0), e = Math.floor(m / 1e4), r = m % 1e4; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  const yearsIn = (y, L) => (L || []).some(x => [...String(x || '').matchAll(/(\d+(?:\.\d+)?)\s*(년|개월)/g)].some(m => near(m[2] === '년' ? +m[1] : +m[1] / 12, y))), rateIn = (v, L) => (L || []).some(x => [...String(x || '').matchAll(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)/g)].some(m => Math.abs(+m[1] - +v) < 1e-9));
  /** things → 도구 칸. o = { users: 사용자 말(최근 것부터), money: 글 → [{ v 만 원 }], seen: (만 원, 역할) → 앞 조회에서 그 역할의 돈으로 나온 값의 이름, last: 앞 계산의 집값 { what, v } } → { args, notes, says, last } | { stop } */
  function money(name, args0, o) {
    const S = SLOTS[name], a = Object.assign({}, args0 || {}), notes = [], says = []; if (!S) return { args: a, notes, says };
    const L = (Array.isArray(a.things) ? a.things : []).filter(x => x && TYPES.indexOf(x.type) >= 0).map(x => Object.assign({}, x, { what: String(x.what || '').trim() })), unsure = String(a.unsure || '').trim(), use = flat(a.use), asked = flat(a.asked); ['things', 'unsure', 'use', 'asked'].concat(S).forEach(k => { delete a[k]; });
    const U = (o.users || []).map(String), all = U.flatMap(u => { const M = o.money(u).map(m => m.v); /* '월급 500'처럼 단위 없이 쓴 숫자도 사용자가 말한 숫자(만 원) */ return M.concat([...u.matchAll(/(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d{2,6})(?![\d.,]|\s*(?:%|퍼센트|프로|년|개월|달|월|일|㎡|평|살|세|층|동|호|번|차|채|명|억|천|만))/g)].map(z => +z[1].replace(/,/g, '')).filter(v => !M.some(x => near(x, v)))); }), cnt = v => all.filter(x => near(x, v)).length, PCT = U.flatMap(u => [...u.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)/g)].map(z => +z[1])), wT = x => x.what || { home: '집', new_loan: '새 대출', old_loan: '기존 대출', me: '내 돈' }[x.type];
    const stop = (why, msg) => ({ stop: { ok: false, why, value: { msg } } }), ask = (k, t) => ({ stop: { ok: false, why: 'need', need: [k], ask: { key: k, t: unsure ? `말씀하신 '${unsure}'은 어떤 숫자인가요? ${t}` : t, why: '이걸 여쭤보는 이유: 이 금액이 있어야 정확히 계산할 수 있어요' }, value: { msg: '짐작해 계산하지 말고 이 질문을 한 번만 자연스럽게 하세요. 이미 확인한 것은 다시 묻지 마세요' } } });
    /* 이번 질문이 이 계산을 물었는지(동네 비교 질문에 앞 턴의 대출 계산이 붙던 것). 한 번만 확인하고 다시 부르면 그대로 계산 */
    if (!o.again && !(asked.length > 1 && flat(U[0]).indexOf(asked) >= 0)) return stop('not_asked', '이번 질문에서 이 계산을 물은 말이 확인되지 않아요 — 묻지 않았으면 이 도구 없이 이번 질문에만 답하고, 물었으면 asked 에 이번 질문의 그 말을 글자 그대로 넣어 다시 부르세요');
    if (!L.length && !a.apt && a.all !== 'y' && !a.pay) return stop('things', 'things 에 사용자가 말한 숫자를 대상(home·new_loan·old_loan·me)마다 나눠 적어 다시 부르세요');
    const of = t => L.filter(x => x.type === t), pick = C => (C.length < 2 ? C[0] : use ? C.find(x => flat(x.what) === use) || null : null);
    /* 한 번만 말한 숫자를 두 대상에 적음 */
    const MF = ['amount', 'budget', 'deposit', 'rent', 'pay', 'income'];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const x = L[i], y = L[j], m = MF.map(k => +x[k]).find(v => v > 0 && MF.some(k => +y[k] > 0 && near(y[k], v)) && cnt(v) === 1), r = x.rate > 0 && +x.rate === +y.rate && PCT.filter(z => z === +x.rate).length === 1 ? +x.rate : 0, yd = x.years > 0 && +x.years === +y.years && U.reduce((n, u) => n + [...u.matchAll(/(\d+(?:\.\d+)?)\s*(년|개월)(?!\s*(?:전|뒤|후))/g)].filter(z => near(z[2] === '년' ? +z[1] : +z[1] / 12, +x.years)).length, 0) === 1, nw = x.type === 'new_loan' ? x : y.type === 'new_loan' ? y : null, ol = x.type === 'old_loan' ? x : y.type === 'old_loan' ? y : null;
      /* 금리·기간은 이미 있는 대출·카드의 것으로 보고 새 대출에서는 뺌(되묻지 않고 가정으로 계산하고, 무엇을 뺐는지 밝힘) */
      if (nw && ol && yd) delete nw.years;   // 금리와 따로 봄(할부 5년을 새 대출에도 적어 5년 대출로 계산하던 것)
      if (!m && r && nw && ol) { delete nw.rate; continue; }
      if (m || r) return stop('twice', `${m ? koM(m) : `연 ${r}%`}은(는) 한 번 말한 숫자인데 '${wT(x)}'와 '${wT(y)}' 두 곳에 적었어요 — 하나에만 적으세요. 어느 쪽인지 분명하지 않으면 unsure 에 적으세요`); }
    /* 숫자의 출처: 사용자 말 → 앞 조회의 돈 칸 → 집값에서 셈한 값. 어디에도 없으면 쓰지 않음 */
    const homes = of('home').filter(x => x.amount > 0 || x.deposit > 0 || x.rent > 0), home = pick(homes), me = {}, old = of('old_loan'), nl = pick(of('new_loan')); of('me').forEach(x => ['amount', 'budget', 'income', 'per'].forEach(k => { if (x[k] && !me[k]) me[k] = x[k]; }));
    if ((name === 'loan_limit' || name === 'comm_loan') && !home && nl && nl.pay > 0 && !a.apt) return stop('use_tool', `집값이 아니라 한 달에 갚을 수 있는 돈 ${koM(nl.pay)}을 말했어요 — 집값을 되묻지 말고 loan_payment 를 같은 things 로 부르세요(빌릴 수 있는 원금을 셈해요)`);
    const from = (v, role) => (cnt(v) ? 'said' : (o.seen && o.seen(v, role)) || ''), lack = (v, x) => stop('money_said', `${koM(v)}(${x})은(는) 사용자가 말한 금액도, 앞 조회에 그런 돈으로 나온 금액도 아니에요 — 말하지 않았으면 그 칸을 비우고 다시 부르세요`), year = x => (x.per === 'month' ? 12 : 1), pays = old.filter(x => x.pay > 0);
    for (const [x, k, w] of (S.indexOf('income') >= 0 ? [[me, 'income', '소득']] : []).concat(S.some(z => /^debt/.test(z)) ? pays.map(x => [x, 'pay', '갚는 돈']) : [])) if (x[k] > 0) { if (!cnt(x[k])) return lack(x[k], w); if (!x.per) return stop('money_unit', `${w} ${koM(x[k])}이 한 달치인지 1년치인지 per 에 적어 다시 부르세요`); }
    /* 첫 턴에도: 새 대출에 적은 숫자가 사용자의 말에서 다른 것(매매가·카드·할부) 바로 뒤에 붙어 있으면 한 번만 다시 보게 함. 다시 불러도 그대로면 그대로 계산(맞는 호출을 막지 않음) */
    const ownWord = (x, k) => { const v = +x[k], cutL = z => z.split(/[,.?!\n]|(?:인데|이고|이며|지만|은데|는데|에서|이면|라면)\s*|(?<=\d\s*(?:%|퍼센트|프로|년|개월|억|천\s*만|만|천|원)\s*원?[가-힣]{0,2})\s+/).pop(), MY = /(대출|빌|융자|주담대|모기지|원금)/, W = flat(x.what), seen = [];
      for (const u of U) { const L0 = k === 'amount' ? o.money(u).filter(m => near(m.v, v) && m.i != null).map(m => [m.i, m.i + String(m.s || '').length]) : [...u.matchAll(k === 'rate' ? /(?:연\s*)?(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)/g : /(\d+(?:\.\d+)?)\s*(년)/g)].filter(m => near(+m[1], v)).map(m => [m.index, m.index + m[0].length]);
        for (const [i, j] of L0) { const pre = cutL(u.slice(0, i)), post = u.slice(j, j + 12); seen.push(MY.test(k === 'amount' ? pre : pre.replace(/(신용|카드|학자금|기존)\s*대출/g, '')) || /^\s*(?:원)?\s*(?:을|를|은|는|짜리)?\s*(대출|빌리|빌려|융자|받)/.test(post) ? '' : (k === 'amount' ? /(매매가?|집값|시세|분양가|매수가|보증금|전세금?)/ : /(신용카드|카드|할부|리볼빙|마이너스\s*통장|마통|학자금|신용대출|사채)/).exec(pre)); } }
      const H0 = seen.filter(z => z && W.indexOf(flat(z[0])) < 0); return seen.length && H0.length === seen.length ? H0[0][0] : ''; };
    for (const x of of('new_loan')) for (const k of ['amount', 'rate', 'years']) { const w = x[k] > 0 ? ownWord(x, k) : ''; if (!w) continue; if (o.roleAsked) { const W1 = w === '매매' ? '매매가' : w, ob = { amount: `${koM(+x[k])}을`, rate: `연 ${+x[k]}%를`, years: `${+x[k]}년을` }[k]; says.push((k === 'amount' ? `${ob} ${W1}${jo(W1, '이', '가')} 아니라 빌리는 돈으로 보고 계산했어요.` : k === 'rate' ? `${ob} ${W1} 금리가 아니라 ${wT(x)} 금리로 보고 계산했어요.` : `${ob} ${W1} 기간이 아니라 ${wT(x)} 기간으로 보고 계산했어요.`) + ' 다르면 말씀해 주세요.'); continue; } return stop('role_check', `'${wT(x)}'에 적은 ${k === 'amount' ? koM(+x[k]) : k === 'rate' ? `연 ${+x[k]}%` : `${+x[k]}년`}은(는) 사용자의 말에서 '${w}' 뒤에 나온 숫자예요 — ${k === 'amount' ? '집·상가·땅의 값이면 home 에' : '이미 쓰는 카드·할부·대출의 것이면 old_loan 에'} 적고 새 대출에서는 비워 다시 부르세요. 사용자가 새 대출의 ${{ amount: '금액', rate: '금리', years: '기간' }[k]}으로 말한 것이 맞으면 그대로 다시 부르세요`); }
    const zero = x => x && x.rate === 0 && (rateIn(0, U) || U.some(u => /무이자/.test(u))), useRate = x => { if (zero(x)) { a.rate = 0; return; } if (!x || !(x.rate > 0)) return; a.rate = +x.rate; if (!rateIn(x.rate, U)) notes.push(`금리 연 ${+x.rate}%는 비교해 보려고 넣은 값이에요`); };
    const needHome = (k, f, role, t) => { if (!home && homes.length > 1) return stop('use', '집이 여럿이에요 — 계산할 집의 what 을 use 에 적고, 여럿을 견주면 하나씩 따로 부르세요'); const v = home ? +home[f] || 0 : 0; if (!(v > 0)) return a.apt || a.all === 'y' ? null : ask(k, t); const g = from(v, role); if (!g) return lack(v, wT(home)); a[k] = v;
      /* 앞에서 정한 매매가가 있는데 무슨 금액인지 밝히지 않은 새 금액만 말함('예사는 10억') — 매매가인지 예산인지 한 번 확인 */
      if (role === 'price' && g === 'said' && o.last && o.last.v !== v && flat(o.last.what) === flat(home.what) && o.money(U[0] || '').some(m => near(m.v, v)) && flat(U[0]).indexOf(flat(home.what)) < 0 && !/(매매|집값|가격|시세|짜리|건물값|땅값|매물)/.test(U[0]) && !/매매가(인가요|예요\?|인지)|예산(인가요|인지)/.test(o.lastBot || '')) return { stop: { ok: false, why: 'need', need: ['price'], ask: { key: 'price', t: `${koM(v)}은 ${wT(home)} 매매가인가요, 아니면 쓸 수 있는 예산인가요?`, why: `이걸 여쭤보는 이유: 앞에서는 ${wT(home)} 매매가를 ${koM(o.last.v)}으로 봤어요` }, value: { msg: '어느 쪽인지 짐작해 계산하지 말고 이 질문을 한 번만 하세요. 앞에서 본 계산은 그대로 두세요' } } };
      if (role === 'price') { if (g !== 'said') says.push(`앞에서 본 ${g}의 ${koM(v)}을 집값으로 계산했어요.`); else if (o.last && o.last.v !== v && flat(o.last.what) === flat(home.what) && o.money(U[0] || '').some(m => near(m.v, v))) says.push(`${wT(home)} 매매가를 ${koM(o.last.v)}에서 ${koM(v)}으로 바꿔 계산했어요.`); } return null; };
    /* 계산의 대상: 종류·지역·값 */
    /* 물건의 이름만 남김(종류·지역·값·가리키는 말을 뺀 나머지): 같은 동·같은 값이어도 단지나 건물이 다르면 다른 집 */
    const nmOf1 = x => String(x || '').split(/[\s,·]+/).map(w => w.replace(/(아파트|오피스텔|빌라|연립|다세대|단독주택|단독|다가구|주택|상가|사무실|점포|건물|빌딩|땅|토지|대지|공장|창고|매물|매매|집)$/, '')).filter(w => w && !/^(그|이|저|위|앞|해당|방금|다른|사려는|살|새|첫|내|우리)$/.test(w) && !/\d\s*(억|만|천|평|㎡)/.test(w) && !/(특별시|광역시|시|군|구|동|읍|면|리)$/.test(w) && !(o.placeKey && o.placeKey(w))).join('');
    const CLS = [['offi', /오피스텔/], ['apt', /아파트/], ['villa', /빌라|연립|다세대/], ['house', /단독|다가구|주택/], ['shop', /상가|사무실|점포/], ['land', /땅|토지|대지|임야|농지/], ['factory', /공장|창고/], ['building', /건물|빌딩/]], clsOf = x => { const L = CLS.filter(z => z[1].test(String(x || '').replace(/주택\s*담보/g, ''))).map(z => z[0]); return L.length === 1 ? L[0] : ''; }, sigOf = () => ({ cls: clsOf(home && home.what) || clsOf(U[0]), place: o.placeKey ? o.placeKey(U[0] || '') || (home && o.placeKey(home.what || '')) || '' : '', price: home ? +home.amount || 0 : 0, nm: nmOf1(home && home.what) }),
      homeOf = () => { if (!home) return null; const c = sigOf(); if (!c.place && o.placeKey) for (const u of U) { c.place = o.placeKey(u); if (c.place) break; } return c; };
    let r = null;
    if (name === 'loan_payment') { const loans = of('new_loan').concat(old), P = use ? loans.find(x => flat(x.what) === use) : of('new_loan').length === 1 ? of('new_loan')[0] : loans.length === 1 ? loans[0] : null;
      if (!P && loans.length > 1) return stop('use', '대출이 여럿이에요 — 사용자가 물은 대출의 what 을 use 에 적어 다시 부르세요. 어느 대출인지 분명하지 않으면 짧게 물어보세요');
      if (!P || !(P.amount > 0)) { const Q = P || of('new_loan')[0] || null;
        /* 한 달에 감당할 돈만 말함 → 보통 기준(연 4%·30년)으로 빌릴 수 있는 원금을 셈함 */
        const rt = zero(Q) ? 0 : Q && Q.rate > 0 && rateIn(Q.rate, U) ? +Q.rate : 4, yr = Q && Q.years > 0 && yearsIn(Q.years, U) ? +Q.years : 30;
        if (Q && Q.type === 'new_loan' && Q.pay > 0) { if (!cnt(Q.pay)) return lack(Q.pay, '감당할 돈'); const m = Q.pay / (Q.per === 'year' ? 12 : 1), i = rt / 1200, n = yr * 12; a.principal = Math.floor((i ? m * (1 - Math.pow(1 + i, -n)) / i : m * n) / 100) * 100; a.years = yr; if (rt !== 4) a.rate = rt; else if (rateIn(4, U)) a.rate = 4; if (!(Q.years > 0)) a.years_free = 'y';
          says.push(`매달 ${koM(m)}까지 갚는다면 연 ${rt}%·${yr}년 기준으로 약 ${koM(a.principal)}까지 빌리는 셈이에요. 금리나 기간을 알려 주시면 다시 계산해 드려요.`); return { args: a, notes, says, last: null }; }
        /* 금액을 말하지 않음 → 앞에서 본 한도나 앞에서 계산한 대출로 먼저 계산. 집값만 있으면 한도부터 구하게 */
        /* 한도는 그 한도를 낸 매매가가 지금 묻는 집과 같을 때만(다른 상가 10억에 앞 3억 상가의 한도를 쓰던 것) */
        /* 한도는 그것을 낸 집과 지금 묻는 집이 같을 때만: 종류·지역·값이 모두 어긋나지 않아야 함(10억 아파트 한도를 10억 상가에, 3억 상가 한도를 3억 아파트에 쓰던 것). 무엇의 한도인지 모르면 다시 구함 */
        const ch = (o.cap && o.cap.home) || null, cur = sigOf(), capP = (ch && ch.price) || (o.cap && o.cap.price) || 0, other = /(다른|새로운|말고|아니고|대신)/.test(U[0] || '') && home && home.amount > 0,
          fit = !other && (ch ? (!ch.cls || !cur.cls || ch.cls === cur.cls) && (!ch.place || !cur.place || ch.place === cur.place) && (!cur.price || !ch.price || near(ch.price, cur.price)) && (!cur.nm || cur.nm === ch.nm) : !(home && home.amount > 0) && !cur.cls && !cur.place || (!!capP && !!cur.price && near(capP, cur.price) && !cur.cls));
        if (o.cap && o.cap.v > 0 && fit) { a.principal = o.cap.v; if (rt !== 4) a.rate = rt; a.years = yr; if (!(Q && Q.years > 0)) a.years_free = 'y'; says.push(o.cap.prev ? `앞에서 계산한 대출 ${koM(o.cap.v)} 기준이에요.` : `빌릴 금액을 말씀하지 않아, 앞에서 본 한도 ${koM(o.cap.v)}을 빌린다고 보고 계산했어요.`); return { args: a, notes, says, last: null }; }
        if (((home && home.amount > 0) || (o.cap && !fit)) && !o.capTried) return stop('cap_first', `빌릴 금액을 말하지 않았어요 — ${home && home.amount > 0 ? `매매가 ${koM(home.amount)}은 빌리는 돈이 아니에요` : '앞에서 본 한도는 다른 집의 한도예요'}. 먼저 한도를 구하고(주택 loan_limit · 상가·건물·땅·오피스텔 comm_loan) 그다음 new_loan 의 amount 를 비운 채 이 도구를 다시 부르면 그 한도로 월 상환액을 계산해요`);
        return ask('principal', '얼마를 빌리는 것으로 계산할까요?'); }
      if (P.type === 'new_loan' && o.last && !home && cnt(P.amount) && o.money(U[0] || '').some(m => near(m.v, P.amount)) && !/(대출|빌|융자|주담대|모기지|원금|갚)/.test(U[0]) && !/(빌|대출|얼마)[^?]*\?/.test(o.lastBot || '')) return { stop: { ok: false, why: 'need', need: ['principal'], ask: { key: 'price', t: `${koM(+P.amount)}은 매매가인가요, 쓸 수 있는 예산인가요, 아니면 빌릴 돈인가요?`, why: `이걸 여쭤보는 이유: 앞에서는 ${o.last.what || '집'} 매매가를 ${koM(o.last.v)}으로 봤어요` }, value: { msg: '어느 쪽인지 짐작해 계산하지 말고 이 질문을 한 번만 하세요' } } };
      if (P.type === 'new_loan' && o.last && near(o.last.v, P.amount) && cnt(P.amount) === 1) return stop('twice', `${koM(P.amount)}은(는) 앞에서 '${o.last.what || '집'}'의 매매가로 쓴 숫자예요 — 빌릴 돈으로 쓰지 마세요. 빌릴 금액을 말하지 않았으면 new_loan 의 amount 를 비워 다시 부르세요`);
      const v = +P.amount, hm = home && home.amount > 0 && from(+home.amount, 'price') ? +home.amount : 0, cut = hm > 0 && me.amount > 0 && cnt(me.amount) > 0 && near(hm - me.amount, v), pct = hm ? PCT.find(z => near(hm * z / 100, v)) : 0, g = from(v, 'nloan');
      if (!g && !cut && !pct) return lack(v, wT(P)); a.principal = v;
      if (g !== 'said') says.push(cut ? `집값 ${koM(hm)}에서 내 돈 ${koM(me.amount)}을 뺀 ${koM(v)}을 빌린다고 보고 계산했어요.` : pct ? `집값 ${koM(hm)}의 ${pct}%인 ${koM(v)}을 빌린다고 보고 계산했어요.` : `빌릴 금액을 말씀하지 않아, 앞에서 본 한도 ${koM(v)}을 빌린다고 보고 계산했어요.`);
      useRate(P); if (P.years > 0 && yearsIn(P.years, U)) a.years = +P.years; else { a.years = 30; a.years_free = 'y'; }   // 말하지 않은 기간은 늘 30년(AI 마다 20년·30년으로 달라지지 않게)
      /* 둘 이상에서 골랐을 때만: 무엇을 계산하고 무엇을 넣지 않았는지 */
      const ex = loans.filter(x => x !== P).map(x => { const z = [x.rate > 0 && rateIn(x.rate, U) ? `연 ${+x.rate}%` : '', x.years > 0 && yearsIn(x.years, U) ? `${+x.years}년` : '', x.amount > 0 && cnt(x.amount) ? koM(x.amount) : '', x.pay > 0 && cnt(x.pay) ? `${x.per === 'year' ? '1년' : '월'} ${koM(x.pay)}` : ''].filter(Boolean).join(' '); return z ? `${wT(x)} ${z}` : ''; }).filter(Boolean), t = ex.join(', ');
      if (t) says.push(`${wT(P)} ${koM(v)}만 계산했고, ${t}${/%$/.test(t) ? '는' : jo(t, '은', '는')} 넣지 않았어요.`); }
    else if (name === 'refi_calc') { const C = old.filter(x => x.amount > 0), B0 = pick(C); if (!B0) return C.length > 1 ? stop('use', '대출이 여럿이에요 — 갈아탈 대출의 what 을 use 에 적으세요') : ask('balance', '남은 대출금은 얼마인가요?'); if (!cnt(B0.amount)) return lack(+B0.amount, wT(B0)); a.balance = +B0.amount; if (B0.rate > 0 && rateIn(B0.rate, U)) a.cur_rate = +B0.rate; if (B0.years > 0 && yearsIn(B0.years, U)) a.years = +B0.years; if (nl && nl.rate > 0 && rateIn(nl.rate, U)) a.new_rate = +nl.rate; }
    else if (name === 'jeonse_loan') { r = needHome('deposit', 'deposit', 'dep', '전세 보증금은 얼마인가요?'); if (r) return r; if (me.income > 0) a.income = me.income * year(me); useRate(nl); }
    else if (name === 'afford') { const p0 = of('new_loan').find(x => x.pay > 0), y0 = p0 || nl; if (y0 && y0.years > 0 && yearsIn(y0.years, U)) { if (y0.years >= 5 && y0.years <= 40 && Number.isInteger(+y0.years)) a.term = +y0.years; else notes.push(`갚는 기간 ${+y0.years}년은 이 계산기 범위(5~40년) 밖이라 30년으로 계산했어요`); } if (p0) { if (!cnt(p0.pay)) return lack(p0.pay, '감당할 돈'); a.pay = Math.round(p0.pay / (p0.per === 'year' ? 12 : 1)); } if (me.income > 0) a.income = me.income * year(me); const c = +me.amount || +me.budget || 0; if (c > 0) { if (!cnt(c)) return lack(c, '내 돈'); a.cash = c; } useRate(y0); if (pays.length) a.debt_pay = Math.round(pays.reduce((n, x) => n + x.pay / (x.per === 'year' ? 12 : 1), 0)); }
    else { r = needHome('price', 'amount', 'price', name === 'comm_loan' || name === 'loan_limit' ? '사려는 집(상가·땅)의 매매가가 얼마인가요?' : '집(부동산) 매매가가 얼마인가요?'); if (r) return r;
      if (name === 'loan_limit') { if (me.income > 0) a.income = me.income * year(me); if (pays.length) a.debt = Math.round(pays.reduce((n, x) => n + x.pay * year(x), 0)); }
      if (name === 'loan_limit' || name === 'comm_loan') { useRate(nl); old.filter(x => x.rate > 0 && rateIn(x.rate, U)).forEach(x => says.push(`${wT(x)} 금리 연 ${+x.rate}%는 새 대출 금리로 쓰지 않았어요.`)); }
      if (name === 'comm_loan' && home && home.rent > 0) { if (!cnt(home.rent)) return lack(+home.rent, '월세'); a.rent_month = +home.rent; } if (name === 'closing_costs' && home && home.deposit > 0 && from(+home.deposit, 'dep')) a.jeonse = +home.deposit; }
    if (old.length && !pays.length) { if (name === 'loan_limit' || name === 'afford') notes.push('이미 있는 대출은 1년에 갚는 원리금을 몰라 소득 기준(DSR)에 넣지 않았어요 — 그만큼 한도가 줄 수 있어 아직 확정 전이에요'); else if (name === 'comm_loan') notes.push('이미 있는 대출은 이 상한에 넣지 않았어요 — 은행 심사에서 한도가 줄 수 있어요'); }
    return { args: a, notes, home: /^(loan_limit|comm_loan)$/.test(name) ? homeOf() : null, says: [...new Set(says)], last: home && a.price > 0 ? { what: home.what, v: a.price } : null }; }
  /** 도구 결과 속 '돈'만: [{ v 만 원, is }] — 건수·날짜·면적·3.3㎡당 단가는 돈으로 기억하지 않음(거래 750건이 대출 750만 원이 되던 것). 역할은 그 값이 나온 칸 이름으로 */
  const MKEY = { price: 'price', sale: 'price', jeonse_med: 'dep', dep: 'dep', max: 'nloan', cashNeed: 'cash', cap_amt: 'nloan', upper: 'nloan', principal: 'nloan' };
  function factsOf(tool, r, moneyIn) { const out = [], put = (v, is) => { v = Math.round(+v); if (v > 0 && !out.some(x => x.v === v && x.is === is)) out.push({ v, is }); }, LOANT = /^(loan_limit|comm_loan|loan_payment|afford)$/.test(tool), v = (r && r.value) || {};
    const walk = (x, d) => { if (!x || typeof x !== 'object' || d > 3) return; if (Array.isArray(x)) { x.slice(0, 20).forEach(y => walk(y, d + 1)); return; } Object.entries(x).forEach(([k, y]) => { if (typeof y === 'number') { const is = MKEY[k]; if (is && (is !== 'nloan' && is !== 'cash' ? true : LOANT)) put(y, is); } else if (k !== 'calcView' && y && typeof y === 'object') walk(y, d + 1); }); }; walk(v, 0);
    ((r && r.tradeTables) || []).forEach(g => { const H = (g && g.head) || []; ((g && g.rows) || []).slice(0, 10).forEach(row => { if (Array.isArray(row)) row.forEach((c, i) => { const h = String(H[i] || ''), is = /3\.3|㎡당/.test(h) ? '' : /거래가|매매/.test(h) ? 'price' : /보증금|전세/.test(h) && !/월세/.test(h) ? 'dep' : ''; if (is) { const m = moneyIn(String(c).split('\n')[0])[0]; if (m) put(m, is); } }); }); });
    if (/^(nonres_rank|region_rank)$/.test(tool) && Array.isArray(v.rows)) v.rows.forEach(x => String(x).split(' — ').forEach(z => { if (/^\s*[\d,억만천\s]+원/.test(z)) { const m = moneyIn(z)[0]; if (m) put(m, 'price'); } }));
    return out; }

  /* ---------- 조회 결과의 뜻 ----------
     '0건 확인'과 '못 찾음·자료 없음·조회 실패·아직 조회하지 않음'을 답이 서로 바꿔 말하던 것(장유 원룸 0건·김해 자료 없음·민락동 84㎡ 없음 — 셋 다 거래가 있었음) */
  const DATA = /^(area_trades|region_lease|nonres_rank|region_rank|budget_search|market_lookup|comm_price|trade_volume|price_trend|home_search|oneroom_rent|market_temp|region_stats|villa_gap|presale_deal)$/;
  const LOOK = { zero: ['0건 확인', '이 조건의 신고가 0건인 것을 확인했어요. 지역·기간·면적 조건을 함께 밝히고 "이 조건에서는 0건"이라고만 쓰세요'], name: ['이름을 찾지 못함', '조건에 맞는 이름·항목을 찾지 못한 것이에요. 거래가 없다는 뜻이 아니에요'], nodata: ['자료 없음', '집예보에 그 자료가 없어요. 거래가 없다는 뜻이 아니에요'], fail: ['조회 실패', '조회하지 못했어요. 거래가 없다는 뜻이 아니에요'], wait: ['아직 조회하지 않음', '조건이 맞지 않아 아직 조회하지 않았어요. 거래가 없다는 뜻이 아니에요'] };
  function lookup(r) { if (!r || r.dup) return ''; const v = r.value && typeof r.value === 'object' ? r.value : {}; if (v.checked_all === false && (r.ok || /^(nomatch|notfound|nodata)$/.test(String(r.why || '')))) return 'fail';   /* 덜 읽은 결과는 '조건에 맞는 것이 없다'도 확인이 아님 */ if (r.ok) { const T = (r.tradeTables || []).find(x => x && Array.isArray(x.rows)), t0 = T && T.sum && T.sum.n; return v.n === 0 || v.total === 0 || t0 === 0 || (v.wolse && v.jeonse && !v.wolse.n && !v.jeonse.n) ? 'zero' : 'found'; }
    const w = String(r.why || ''); return /^(nomatch|notfound|dong_unknown|gap)$/.test(w) ? 'name' : w === 'nodata' ? 'nodata' : /^(fail|error|timeout|empty|limit)$/.test(w) ? 'fail' : 'wait'; }
  const placeKey = x => [x.region, x.dong].filter(Boolean).join(' ') || String(x.q || '');
  /* 조회 하나의 조건 = 도구에 넣은 칸 전부. 화면에 보이는 모양만 정하는 칸(VIEW)만 뺌 — 여기에 없는 칸은, 앞으로 새로 생기는 칸도, 모두 비교에 들어감(칸을 하나씩 더하다가 신규·갱신, 직거래, 지번의 실패가 사라졌음).
     도구마다 이름이 다른 같은 칸(ALIAS)과 비운 것과 같은 기본값(DEFAULT)만 맞춤 */
  const VIEW = { show: 1, n: 1, limit: 1, offset: 1, sort: 1, order: 1, assume: 1, rough: 1, area_free: 1 }, ALIAS = { budget_search: { max: 'price_max', min: 'price_min' }, villa_gap: { budget: 'price_max' } },
    DEFAULT = { area_trades: { deal: 'sale' }, budget_search: { kind: 'apt' }, region_lease: { mode: 'stat' }, comm_price: { type: 'shop' }, oneroom_rent: { band: '1' }, nonres_rank: { metric: 'hi' }, home_search: {}, market_lookup: {} };
  const FILL = /(시세|실거래가?|가격|거래|매매|전세|월세|전월세|얼마|최근|아파트|빌라|연립|다세대|오피스텔|단독주택|단독|다가구|상가|사무실|통건물|건물|꼬마빌딩|토지|땅|공장|창고|단지|주택|찾기|추천|조회|알려\s*줘|보여\s*줘|의|에서|에|근처|주변)/g;
  /** → { place, c: { 칸: 값 } } */
  function condOfCall(tool, a0, o) { o = o || {}; const a = Object.assign({}, DEFAULT[tool] || {}), AL = ALIAS[tool] || {}, c = {}, nv = v => (typeof v === 'number' ? String(v) : typeof v === 'string' ? flat(v) : JSON.stringify(v)); Object.entries(a0 || {}).forEach(([k, v]) => { if (v != null && v !== '') a[AL[k] || k] = v; });
    const q = typeof a.q === 'string' ? a.q : '', place = [a.region || (a.code && o.codeName ? o.codeName(a.code) : '') || a.code || '', a.dong].filter(Boolean).join(' ') || q; ['region', 'code', 'dong'].forEach(k => { delete a[k]; }); Object.keys(VIEW).forEach(k => { delete a[k]; });
    /* 글(q)로 받는 도구: 그 글(AI 가 도구에 넣은 글)에서 종류·거래·기간·면적을 칸으로 바꾸고, 바꾸지 못한 나머지 조건은 글 그대로 */
    if (q) { delete a.q; const ks = kindOfTool(tool, { q }, x => (o.kinds ? o.kinds(x) : []).map(k => KIND[k] || k)), A = o.area ? areas(q, ks[0] || 'apt', o.area).filter(z => z.args) : [], mo = periodTok(q), dl = dealTok(q); if (ks.length) a.kind = ks.join('+'); a.deal = dl.length ? dl.join('+') : 'sale'; if (/전세(?!가?율)/.test(q) && !/월세/.test(q)) a.lease = 'jeonse'; else if (/월세/.test(q) && !/전세/.test(q)) a.lease = 'wolse'; if (mo.length) a.months = mo.join('+'); A.forEach(z => Object.assign(a, z.args));
      let rest = q; A.forEach(z => { rest = rest.split(z.said).join(' '); }); rest = rest.replace(/(\d+|한|두|세|네|반)\s*(년|개월|달)(\s*반)?/g, ' ').replace(/\S+(?:특별시|광역시|특별자치시|특별자치도|시|도|구|군|동|읍|면|가|리)(?=\s|$)/g, ' ').replace(FILL, ' ').replace(/[\s?!.,]+/g, ' ').trim(); if (rest) a.rest = rest; }
    if (tool === 'comm_price') { a.kind = a.type; delete a.type; a.deal = 'sale'; } if (tool === 'oneroom_rent') { a.deal = 'rent'; a.room = a.band; delete a.band; } if (tool === 'region_lease') a.deal = 'sale+rent'; if (tool === 'price_trend' || tool === 'region_rank') { a.kind = 'apt'; a.deal = 'sale'; }
    if (/^(jeonse|wolse)$/.test(String(a.deal))) { a.lease = a.deal; a.deal = 'rent'; } if (tool === 'nonres_rank' && !a.deal) a.deal = 'sale'; if (a.kind === 'off') a.kind = 'offi';
    Object.keys(a).sort().forEach(k => { const v = nv(a[k]); if (v) c[k] = v; }); return { tool, place, c }; }
  /** 실패 f 가 성공 g 로 풀리는지: 같은 도구(또는 기본 거래 도구 area_trades)이고, 같은 곳이고, 모든 칸이 같을 때만 */
  const covers = (f, g, same) => (f.tool === g.tool || g.tool === 'area_trades') && (!f.place || (same ? same(f.place, g.place) : flat(f.place) === flat(g.place))) && [...new Set(Object.keys(f.c).concat(Object.keys(g.c)))].every(k => f.c[k] === g.c[k] || (f.tool === 'nonres_rank' && g.tool === 'area_trades' && ((k === 'metric' || k === 'order') && /^(hi|lo|)$/.test(String(f.c.metric || '')) && (g.args || {}).order === (f.c.metric === 'lo' ? 'low' : 'high') || (k === 'deal' && !f.c[k] && g.c[k] === 'sale') || (/^(from|to|months)$/.test(k) && !f.c[k] && !f.c.period))) /* 순위 도구가 못 받은 같은 지역·종류의 매매를 기본 거래 도구로 받음(같은 순서로 받았을 때만 — 순서 없는 거래나 반대 순서는 순위가 아님) */ || (k === 'rest' && !g.c[k] && !String(g.place || '').split(/[\s,]+/).filter(Boolean).flatMap(w => [w, w.replace(/(특별자치시|특별자치도|특별시|광역시|시|군|구|동|읍|면|도)$/, '')]).filter(w => w.length > 1).sort((p, q) => q.length - p.length).reduce((z, w) => z.split(w).join(''), String(f.c[k] || ''))) /* 글로 받는 도구에 남은 말이 지역 이름뿐(수원·운정) */ || (k === 'lease' && !g.c[k] && g.tool === 'area_trades' && f.c.deal === 'rent'));   // 기본 거래 도구의 전월세 표에는 전세·월세가 따로 다 들어 있음(전세를 답하고도 '전세는 확인 못 함'을 덧붙이던 것)
  const DEALKO = { sale: '매매', rent: '전월세' }, VKO = { renew: { new: '신규', renew: '갱신' }, direct: { exclude: '직거래 제외', only: '직거래만' }, share: { exclude: '지분 제외', only: '지분만' }, lease: { jeonse: '전세', wolse: '월세' }, room: { 1: '원룸', 2: '투룸' } };
  const condSay = x => { const c = x.c, used = { kind: 1, deal: 1, lease: 1, months: 1, mode: 1, metric: 1 }, m = +c.months, L = [x.place, KINDKO[c.kind] || '', c.lease ? VKO.lease[c.lease] : DEALKO[c.deal] || '', m > 0 ? (m % 12 ? `최근 ${m}개월` : `최근 ${m / 12}년`) : '']; let etc = 0; Object.entries(c).forEach(([k, v]) => { if (used[k]) return; if (VKO[k] && VKO[k][v]) L.push(VKO[k][v]); else if (/^(use|zone|name)$/.test(k) || (k === 'jimok')) L.push(k === 'jimok' ? `지목 ${v}` : v); else if (/^(area|py)/.test(k)) L.push('말한 면적'); else if (/^(price|rent|deposit)_/.test(k)) L.push('말한 가격대'); else if (/^(from|to|period)$/.test(k)) L.push('말한 기간'); else etc = 1; }); if (etc) L.push('말한 조건'); return [...new Set(L.filter(Boolean))].join(' '); };
  /** 이 답에서 끝내 조회하지 못한 것: 조회 범위를 정하는 모든 칸이 같은 조회가 되었을 때만 풀린 것으로 봄.
      되물어야 하는 것(need)은 묻는 것이 맞으므로 뺌. 조건이 틀려 돌려준 것(wait)은 고쳐 다시 부르는 것이라 아무 자료도 못 받았을 때만. o = { same(p, q) 같은 곳인지, kinds, area } */
  function unresolved(used, o) { o = typeof o === 'function' ? { same: o } : o || {}; const D = (used || []).filter(u => u && !u.auto && DATA.test(String(u.tool || '')) && u.r && !u.r.dup).map(u => ({ u, st: lookup(u.r), c: Object.assign(condOfCall(u.tool, u.args || {}, o), { args: u.args || {} }) })), ok = D.filter(x => x.st === 'found' || x.st === 'zero') /* 조회가 되었는지는 lookup 한 곳에서만 정함(ok 여도 자료를 다 못 읽은 0건은 실패) */, ASK = /^(need|dong_unknown|need_place|place_many|place_out|place_latest|area_mix|area_clash)$/, seen = new Set();
    return D.filter(x => ok.indexOf(x) < 0 && !ASK.test(String(x.u.r.why || '')) && (x.st === 'wait' ? !ok.length : !ok.some(z => covers(x.c, z.c, o.same)))).map(x => ({ tool: x.u.tool, place: x.c.place, st: x.st, say: condSay(x.c) + (x.u.tool === 'nonres_rank' && /^(hi|lo|)$/.test(String(x.c.c.metric || '')) ? ` ${x.c.c.metric === 'lo' ? '싼' : '비싼'} 순위` : '') })).filter(x => { const k = x.say + x.st; if (seen.has(k)) return false; seen.add(k); return true; }); }

  /* 도구가 다루는 부동산 종류(없으면 대조하지 않음) */
  const KG = { shop: 'b', building: 'b' } /* 상가와 건물은 섞어 부르는 말이라 한 묶음. 공장·창고는 따로(공장을 물었는데 통건물 값으로 답하던 것 — 1/2 당진) */, kindOfTool = (n, a, kindsOf) => n === 'price_trend' || n === 'region_rank' ? ['apt'] : n === 'comm_price' ? ['shop', 'building'] : n === 'oneroom_rent' ? ['villa', 'offi', 'house'] : /^(area_trades|region_lease|nonres_rank|budget_search|trade_volume)$/.test(n) ? (AREA_KINDS[a.kind === 'off' ? 'offi' : a.kind] ? [a.kind === 'off' ? 'offi' : a.kind] : []) : /^(market_lookup|home_search)$/.test(n) ? kindsOf(a.q) : [];
  const jo = (w, a, b) => { const c = String(w || '').slice(-1).charCodeAt(0) - 44032; return c >= 0 && c < 11172 && c % 28 > 0 ? a : b; };
  const KINDKO = { apt: '아파트', villa: '빌라', offi: '오피스텔', house: '단독·다가구', shop: '상가', building: '건물', land: '토지', factory: '공장·창고' };
  /* 글 속 거래 종류·기간. '전세가율'은 둘 다 필요 */
  const KN = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
  const dealTok = x => { const s = String(x || ''), L = []; if (/전세가?율/.test(s)) return ['sale', 'rent']; if (/(매매|팔린|팔렸|팔리는)/.test(s)) L.push('sale'); if (/(전세|월세|전월세)/.test(s)) L.push('rent'); return L; };
  const periodTok = x => { const s = String(x || ''); return [...new Set([...s.matchAll(/(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(년|해|개월|달)(\s*반)?(?!\s*(?:차|된|생|식|전|뒤|후|거주|보유|거치|상환|만기|넘|이상|이하|미만|대출|납부|가입|러))/g)].filter(m => !/(준공|입주|건축|연식|지은\s*지|결혼|무주택|통장|대출|보유|거주)[^.?!\d]{0,8}$/.test(s.slice(0, m.index))).map(m => { const n = +m[1] || KN[m[1]]; return /년|해/.test(m[2]) ? n * 12 + (m[3] ? 6 : 0) : n; }).concat(/반\s*년/.test(s) ? [6] : [], /(?:최근|한|1)\s*분기/.test(s) ? [3] : []).filter(v => v >= 1 && v <= 120))]; };
  const PERIOD_WORD = /(올해|작년|재작년|지난해|상반기|하반기|\d{4}\s*년|이후|부터)/, SIZE_WORD = /(소형|중형|대형|중소형|중대형|큰\s*(?:평|집)|작은\s*(?:평|집))/;
  /* 면적 조건을 푼다는 말(면적·평수를 가리키는 낱말과 함께일 때만) */
  const AREA_OFF = /(?:평수|평형|면적|크기|사이즈)[^.?!,]{0,6}(?:상관\s*없|관계\s*없|무관|구분\s*없|안\s*가리|전체|모두|전부|다\s)|(?:전체|모든|모두|전)\s*(?:면적|평형|평수)|(?:평대?|㎡대?)\s*(?:말고|빼고|아니고)\s*(?:전체|모두|다)/;
  const RENTABLE = { apt: 1, villa: 1, offi: 1, house: 1 }, KIND = { comm: 'shop', bldg: 'building' }, UNK = { shop: 'comm', building: 'bldg' };
  /* 평형은 정수로 거르고 양 끝을 넣으므로(도구 py_min·py_max) '초과·미만'은 그 끝값을 뺀 정수로 */
  const lowP = (v, ex) => (ex ? Math.floor(v) + 1 : Math.ceil(v)), highP = (v, ex) => (ex ? Math.ceil(v) - 1 : Math.floor(v));
  /** 한 말의 면적 조건들 → [{ said, args }] | 모순이면 [{ said, clash: 1 }].
      먼저 뜻(값·끝 포함 여부·단위·전용/공급 기준)으로 읽고, 위·아래 끝을 나눠 말한 것은 한 범위로 묶은 다음, 마지막에 조회 칸으로 바꿈
      — 아파트의 평은 공급 평형(정수) 칸, 전용이라 한 평과 다른 종류의 평은 ㎡ 칸 */
  const PYM = 3.305785, r1 = v => Math.round(v * 10) / 10, SEP = /(각각|따로|또는|혹은|이거나|거나|아니면|비교|견주|vs)/i;
  function areas(x, kind, Q) {
    if (!Q) return []; const t = String(x || '').replace(/전용\s*(\d{2,3})(?![\d.,]|\s*(?:㎡|m2|m²|제곱|평|타입|억|만|년|개|명|%))/g, '전용 $1㎡'), ap = !kind || kind === 'apt'; let at = 0;
    let R = Q.areasOf(t, UNK[kind] || kind || 'apt').map(z => { const n = (z.nums || []).slice(), py = /평/.test(z.said) && !/국평|국민/.test(z.said), op = /(이상|초과|부터|에서|넘|이하|이내|미만|까지|아래|안쪽|사이|[~∼〜-])/.test(z.said), p0 = t.indexOf(z.said, at), i = p0 >= 0 ? p0 : t.indexOf(z.said), end = i + z.said.length; if (i >= 0) at = end;
      const pre = i >= 0 ? t.slice(Math.max(0, i - 14), i) : '', post = i >= 0 ? t.slice(end, end + 14) : '', b = /전용/.test(z.said) || /전용\s*(?:면적)?\s*(?:기준)?\s*(?:으로|이|은|는)?\s*$/.test(pre) || /^\s*(?:아파트\s*)?\(?\s*전용\s*(?:면적)?\s*(?:기준|으로|\))/.test(post) ? 'ex' : /공급|분양\s*면적/.test(z.said) || /(공급|분양)\s*(?:면적)?\s*(?:기준)?\s*(?:으로|이|은|는)?\s*$/.test(pre) || /^\s*\(?\s*공급/.test(post) ? 'sup' : '';
      return { z, said: z.said, n, py, op, b, i, end, one: op && n.length === 1 ? (z.lo && !z.hi ? 'lo' : z.hi && !z.lo ? 'hi' : '') : '' }; });
    /* 한 덩어리로 읽힌 범위 안에 평과 ㎡, 또는 뒤쪽에만 붙은 전용·공급이 섞임('30평 이상 전용 85㎡ 이하') */
    const eb = y => y.b || (y.py ? 'sup' : 'ex');   // 아무 말 없는 평은 공급, ㎡ 는 전용
    for (const y of R) if (y.n.length === 2) { const k = y.said.search(/전용|공급/), d = y.said.search(/\d/); if ((/평/.test(y.said) && /(㎡|m2|m²|제곱)/i.test(y.said)) || (k > d && (/전용[^\d]*$/.test(t.slice(Math.max(0, y.i - 14), y.i)) ? 'ex' : 'sup') !== (y.said[k] === '전' ? 'ex' : 'sup'))) return [{ said: y.said, mix: 1 }]; }
    /* 아래 끝과 위 끝을 나눠 말하면(이고·및·그리고·쉼표·순서 바꿈) 한 범위. 따로·또는·비교라고 하면 각각 */
    if (R.length === 2 && R[0].one && R[1].one && R[0].one !== R[1].one && R[0].i >= 0 && R[1].i >= R[0].end) { const lo = R.find(y => y.one === 'lo'), hi = R.find(y => y.one === 'hi'), said = R[0].i >= 0 && R[1].end > R[0].i ? t.slice(R[0].i, R[1].end) : `${R[0].said} ${R[1].said}`;
      /* '비교'·'각각'이 매매와 전세를 두고 한 말인지, 두 면적을 두고 한 말인지: 두 끝이 겹치면(30 이상·40 이하) 한 범위 — 둘 사이에 '또는·각각'이 있을 때만 따로. 겹치지 않으면(30 이하·40 이상) 나누는 말이 있으면 두 대상, 없으면 모순 */
      const m2 = y => (y.one === 'lo' ? y.z.lo : y.z.hi) || 0, apart = R[0].py === R[1].py && lo.b === hi.b ? lo.n[0] > hi.n[0] : m2(lo) > m2(hi), mid = t.slice(R[0].end, R[1].i), split = apart ? SEP.test(t) : SEP.test(mid);
      if (split) { /* 두 대상 */ } else if (R[0].py !== R[1].py || (R[1].b && eb(R[0]) !== R[1].b)) return [{ said, mix: 1 }]; else {
      if (lo.n[0] > hi.n[0] || (lo.n[0] === hi.n[0] && (lo.z.loEx || hi.z.hiEx))) return [{ said, clash: 1 }];
      R = [{ z: { lo: lo.z.lo, hi: hi.z.hi, loEx: lo.z.loEx, hiEx: hi.z.hiEx, label: '' }, said, n: [lo.n[0], hi.n[0]], py: lo.py, op: true, b: lo.b || hi.b, one: '' }]; } }
    return R.map(y => { const z = y.z, n = y.n, ex = z.loEx, hx = z.hiEx, two = y.op && n.length === 2, N2 = two ? n.slice().sort((a, b) => a - b) : n, out = args => ({ said: y.said, args });
      if (y.py && ap && y.b !== 'ex' && !/^전용/.test(z.label || '')) { if (z.py) return out({ pyeong: z.py }); if (two) return out({ py_min: lowP(N2[0], ex), py_max: highP(N2[1], hx) }); if (y.one === 'lo') return out({ py_min: lowP(n[0], ex) }); if (y.one === 'hi') return out({ py_max: highP(n[0], hx) }); return out({ py: Math.round(n[0]) }); }
      if (y.py && y.b === 'ex' && ap && !/평\s*(?:형)?\s*대/.test(y.said)) { const m = v => r1(v * PYM); return out(two ? { [ex ? 'area_over' : 'area_min']: m(N2[0]), [hx ? 'area_under' : 'area_max']: m(N2[1]) } : y.one === 'lo' ? { [ex ? 'area_over' : 'area_min']: m(n[0]) } : y.one === 'hi' ? { [hx ? 'area_under' : 'area_max']: m(n[0]) } : { area_min: m(n[0] - 0.5), area_under: m(n[0] + 0.5) }); }
      if (!y.py && n.length === 1 && !y.op) return out({ area: n[0] });
      return out(Q.argsOf(z)); }); }
  /** 지금 유효한 조건표. o = { now, before: [앞 말], pend: [각 말이 되물은 답인지], places: 글 → 곳 목록, kinds: 글 → 종류 목록, area: asst-req } · kind 조회하려는 종류 */
  function state(o, kind) {
    const seq = (o.before || []).concat([o.now]), N = seq.length - 1, kindsOf = x => (o.kinds ? o.kinds(x) : []).map(k => KIND[k] || k), pend = i => (o.pend || [])[i] || (i === N && o.pending), full = i => !pend(i) && kindsOf(seq[i]).length > 0 && (o.places ? o.places(seq[i]) : []).length > 0;
    const scan = f => { for (let i = N; i >= 0; i--) { const v = f(seq[i], i); if (v === 'off') return { off: 1, now: i === N }; if (v && v.length) return { v, now: i === N, i, text: seq[i] }; if (full(i)) return null; } return null; };
    const K = scan(kindsOf), kd = kind || (K && K.v[0]) || 'apt', kindAt = i => { for (let j = i; j >= 0; j--) { const v = kindsOf(seq[j]); if (v.length) return v; } return ['apt']; };
    let A = scan(x => (AREA_OFF.test(x) ? 'off' : areas(x, kd, o.area))); if (A && !A.off && !A.now && kindAt(A.i).indexOf(kd) < 0) A = null;   // 앞에서 다른 종류에 붙여 말한 면적
    return { kind: K, area: A, deal: scan(dealTok), months: scan(periodTok), size: SIZE_WORD.test(o.now), periodWord: PERIOD_WORD.test(o.now) }; }
  /* 서버는 도구 하나의 조건 칸이 한도(지금 운영 3000자)를 넘으면 통째로 비움 → 칸이 가장 많은 area_trades 는 설명을 짧게 */
  const SHORT = { assume: '가정한 값 한 줄(답 첫 문단에 밝힘)', from: '달력 시작 YYYY-MM("작년"은 1~12월). "최근 N개월"은 months', pyeong: "아파트 'N평대'의 N",
    py: "아파트 'N평(형)'의 N", py_min: "'N평 이상'", py_max: "'N평 이하'", area_free: '말한 면적과 일부러 다르게 찾을 때만', other: '어느 칸에도 없는 조건 그대로',
    area: '전용 ㎡(59㎡대는 59). 두 면적은 따로 부르기', area_min: 'N 이상', jibun: '지번', name: '단지·건물 이름 하나', price_min: '만 원, 매매가(전월세는 보증금)',
    floor_min: '지하는 음수', built_min: '준공 연도', hh_min: '단지 세대수', land_min: '대지 ㎡', ppy_min: '3.3㎡당 만 원', zone: '용도지역', use: "건물 용도(꼬마빌딩을 물었으면 '꼬마빌딩'·근린생활·판매·업무·숙박·공장·창고·단독·다가구·분양권·입주권)" };
  /** 도구 설명에 칸 더하기(원래 정의는 바꾸지 않음) */
  function extend(defs) {
    return (defs || []).map(d => { const P = d.parameters && d.parameters.properties; if (!P) return d; const add = {};
      if (hasPlace(P)) { add.place_src = PLACE; add.place_said = SAID; }
      if (/^(area_trades|region_lease|nonres_rank|budget_search|trade_volume|comm_price|oneroom_rent|price_trend|market_lookup|home_search)$/.test(d.name)) add.kind_changed = { type: 'string', enum: ['y'], description: d.name === 'area_trades' ? '부동산 종류를 바꿔 물었으면 y' : '앞에서 이야기한 부동산 종류를 사용자가 바꿔 물었을 때만 y' };
      if (d.name === 'nonres_rank') add.want = { type: 'string', enum: ['rank', 'level'], description: '사용자가 묻는 것 — rank: 어디·무엇이 가장 비싼지(싼지)·순위·후보 · level: 얼마인지(시세·가격 수준)' };
      if (d.name === 'oneroom_rent') add.room_said = { type: 'string', description: '원룸·투룸(33㎡ 이하 등)이라고 말한 사용자 글자 그대로. 말하지 않았으면 이 도구를 부르지 말고 area_trades(deal rent)' };
      const SL = SLOTS[d.name]; if (SL) { add.things = THINGS; add.unsure = UNSURE; add.use = USE; add.asked = ASKED; }
      if (/^(acq_tax|closing_costs)$/.test(d.name)) add.own_said = { type: 'string', description: '집 수(첫 집·처음 산다·무주택·1채 있다 등)를 말한 사용자 글자 그대로. 말하지 않았으면 빈 글자 — 그때는 집 수·첫 집 칸을 비움' };
      const P1 = SL ? Object.fromEntries(Object.entries(P).filter(([k]) => SL.indexOf(k) < 0)) : P, must = (hasPlace(P) ? ['place_src'] : []).concat(SL ? ['asked', 'things', 'unsure'] : [], add.own_said ? ['own_said'] : [], add.want ? ['want'] : [], add.room_said ? ['room_said'] : []);
      if (d.name === 'area_trades') { add.py = PYN; add.py_min = { type: 'integer', description: "아파트 'N평 이상'" }; add.py_max = { type: 'integer', description: "아파트 'N평 이하'" }; }
      if (d.name === 'area_trades') Object.entries(SHORT).forEach(([k, v]) => { const p = add[k] || P[k]; if (p) add[k] = Object.assign({}, p, { description: v }); });
      if (!Object.keys(add).length && !ROLE[d.name]) return d; if (SL && CALC_D[d.name]) return Object.assign({}, d, { description: CALC_D[d.name] + IN, parameters: Object.assign({}, d.parameters, { properties: Object.assign({}, P1, add), required: (d.parameters.required || []).filter(k => SL.indexOf(k) < 0).concat(must) }) });
      return Object.assign({}, d, ROLE[d.name] ? { description: ROLE[d.name] + ' ' + String(d.description || '') } : {}, { parameters: Object.assign({}, d.parameters, { properties: Object.assign({}, P1, add), required: (d.parameters.required || []).filter(k => !SL || SL.indexOf(k) < 0).concat(must) }) }); });
  }
  /** 말한 면적 하나 → 전용 ㎡ 가운데(아파트 평은 공급 평형이라 전용으로 어림) */
  function areaM2(z0, o, kind) { const z = z0.args, py = +z.py || (z.pyeong ? +z.pyeong + 4 : 0); if (+z.area) return +z.area; if (!py) return 0; const x = o.area && o.area.areaOf ? o.area.areaOf(`${py}평형`, kind || 'apt') : null; return x && x.lo && x.hi ? (x.lo + x.hi) / 2 : py * PYM * 0.75; }
  /* ---------- '비슷한 가격의 다른 곳' — 기준 값은 앞에서 실제로 보여 준 값 하나, 폭은 늘 위아래 20%(AI 가 기준을 되묻거나 가격 없이 불러 다른 값을 답하던 것 — 1/2 실제 AI 세 번 모두) ---------- */
  const similar = x => /(그\s*(?:가격대|금액대)|(비슷한|비슷하게|같은)\s*(가격|금액|값|가격대|금액대|시세)(?!\s*(?:이야|인가|인지|맞|차이)))/.test(String(x || ''));
  /** 결과 하나가 보여 준 대표 값 → { v 만 원, unit 1=3.3㎡당, what, kind, deal, region, dong, jimok } | null. 순위·비싼 순이면 맨 위 것, 아니면 거래가 가운데값 */
  function refOf(x, money) { const a = (x && x.args) || {}, r = (x && x.r) || {}, v = r.value || {}; if (!r.ok || r.dup) return null; const M = s => money(String(s || '').replace(/\*\*/g, ''))[0] || 0, base = { kind: KIND[a.kind] || a.kind || 'apt', deal: a.deal === 'rent' ? 'rent' : 'sale', region: a.region || '', dong: a.dong || '', jimok: a.jimok || '' }, put = (n, unit, what) => (n > 0 ? Object.assign({ v: Math.round(n), unit, what }, base) : null);
    if (x.tool === 'nonres_rank') { const R0 = String((v.rows || [])[0] || ''), nm = R0.replace(/^\d+\.\s*/, '').split('—')[0].trim(); if (!R0 || a.metric === 'value') return null; if (base.kind === 'land') { base.jimok = a.jimok || '대'; const m = /3\.3\s*㎡당\s*(?:가운데\s*)?([^(·]+)/.exec(R0); return m ? put(M(m[1]), 1, `${nm} 땅(${base.jimok}) 3.3㎡당 값`) : null; } const p = R0.split('—').slice(1).map(z => z.trim()).find(z => /^[\d,]+\s*(억|만)/.test(z)); return p ? put(M(p.split('(')[0]), 0, `${nm} 거래`) : null; }
    const T = (r.tradeTables || []).filter(g => g && Array.isArray(g.rows) && g.rows[0]), ci = g => (g.head || []).findIndex(h => /^(거래가|보증금|전세 보증금|매매가)/.test(String(h)) && !/3\.3/.test(String(h))), D = T.find(g => !Array.isArray(g.months) && /^(계약일|날짜)/.test(String((g.head || [])[0])) && ci(g) >= 0), S0 = T.find(g => Array.isArray(g.months) && ci(g) >= 0);
    if (x.tool === 'recent_trades' || x.tool === 'building_price') { const l = Array.isArray(v.last) ? v.last[0] : null, nm = (a.danji && a.danji.apt) || a.name || ''; return l && l.amt ? put(l.amt, 0, `${nm} 최근 거래`) : D ? put(M(D.rows[0][ci(D)]), 0, `${nm} 최근 거래`) : null; }
    if (x.tool !== 'area_trades') return null; const pl = [String(a.region || '').split(' ').pop(), a.dong].filter(Boolean).join(' ');
    const tp = v.range && Array.isArray(v.range.top) ? v.range.top[0] : null; if (a.order && tp) return put(tp.amt || tp.dep, 0, `${[String(a.region || '').split(' ').pop(), a.dong || tp.dong].filter(Boolean).join(' ')}에서 가장 ${a.order === 'low' ? '싼' : '비싼'} 거래`);
    if (a.order && D) return put(M(D.rows[0][ci(D)]), 0, `${pl}에서 가장 ${a.order === 'low' ? '싼' : '비싼'} 거래`); return S0 ? put(M(String(S0.rows[0][ci(S0)]).split('\n')[0].split('·')[0]), 0, `${pl} 가운데값`) : null; }
  /** 조회 직전 맞춤. o = state 의 것 + { place: 글 → { codes:[…], sido, name, dong, amb } | null, here: 지금 있는 곳 글자, did: 이번 턴에 조회한 곳, hasDong, guName } → { args, scope } | { stop: 결과 } */
  function check(name, args0, o) {
    const a = Object.assign({}, args0 || {}); let src = a.place_src; const said = String(a.place_said || '').trim(); ['place_src', 'place_said', 'area_basis', 'area_said', 'months_said', 'cond_drop', 'kind_changed', 'want', 'room_said'].forEach(k => { delete a[k]; });
    const stop = (why, msg, x) => ({ stop: { ok: false, why, value: Object.assign({ msg }, x || {}) } });
    const rt = textOf(a), P = rt ? o.place(rt) : null; let scope = '', show = ''; const args1 = args0 || {};
    const words = [o.now].concat((o.before || []).slice().reverse()), quoted = (x, L) => !!x && L.some(w => flat(w).indexOf(flat(x)) >= 0), pl0 = x => { const L = (o.places ? o.places(x) : []).filter(Boolean); if (L.length) return L; const p = o.place(x); return p ? [p] : []; };
    /* 여러 곳에 있는 이름(송도동): 앞 대화에서 이미 말한 시·군·구에 그 이름이 있으면 그곳(가장 최근에 말한 것부터). 사이에 다른 지역을 물었어도 다시 묻지 않음 */
    const solve = z => { if (!z || !z.amb) return z; for (const w of words) for (const y of pl0(w)) { if (y.amb || (y.codes || []).length !== 1) continue; const c = (z.codes || []).find(k => k === y.codes[0]); if (!c) continue; const g = (o.guName && o.guName(c)) || y.gu || y.name; if (w !== o.now) solved = `${z.dong || z.name}${jo(z.dong || z.name, '은', '는')} 앞에서 말씀하신 ${g}의 ${z.dong || z.name}으로 봤어요.`; return { codes: [c], sido: y.sido, dong: z.dong || '', gu: z.dong ? g : '', name: z.dong ? `${g} ${z.dong}` : g }; } return z; }, /* 시·군·구 이름 없이 동 이름만 말했고 앞에서 말한 시·군·구에 그 동이 있으면 그곳('울산 동구' 다음 '일산동은?'을 고양 일산동구로 읽던 것) */
      near1 = (x, L) => { if (x !== o.now || L.length !== 1 || L[0].amb || L[0].dong || flat(x).indexOf(flat(String(L[0].name || '').split(/\s+/).pop())) >= 0) return L; const k = (String(x).match(/[가-힣]{2,5}동(?=[은는이가도의에?\s]|$)/) || [])[0]; if (!k) return L; for (const w of words.slice(1)) for (const y of pl0(w)) { if (y.amb || (y.codes || []).length !== 1) continue; const g = (o.guName && o.guName(y.codes[0])) || y.gu || y.name, p = o.place(`${g} ${k}`); if (p && !p.amb && p.dong === k && (p.codes || [])[0] === y.codes[0]) return [p]; } return L; }, pl = x => near1(x, pl0(x)).map(solve); let solved = '';
    if (DATA.test(name) && o.seenList && seenAll(o.now)) return stop('seen_all', `사용자가 지금까지 본 곳 전체를 물었어요 — 다시 조회하지 말고 이 목록 모두로 답하세요: ${o.seenList}`);
    /* 지역 이름을 단지 이름으로 찾지 않음('범어동' → 범어동일하이빌, '동탄' → 동탄 헤리움). 사전에 있는 시·군·구·법정동·생활권 이름이면 지역 시세로. 사용자가 적지 않은 단지 이름이 말한 동 이름으로 시작하는 것도 같음 */
    { const nm = name === 'danji_find' || name === 'building_price' ? String(a.name || '') : name === 'recent_trades' && a.danji ? String(a.danji.apt || '') : ''; if (nm && o.placeWord) { const c0 = nm.replace(/\s*(아파트|오피스텔|시세)\s*$/, '').trim(), W = c0.split(/\s+/).filter(Boolean), all = words.concat(o.botSaid || []).map(flat), pw = w => o.placeWord(w) || /^[가-힣]{1,3}리$/.test(w), isP = W.length && W.every(pw), toks = words.flatMap(w => String(w).split(/[\s,·]+/)).map(w => (pw(w) ? w : w.replace(/(이랑|랑|에서|에|의|은|는|이|가|도)$/, ''))).filter(w => w.length > 1 && pw(w)),
      left = words.concat(o.botSaid || []).flatMap(w => String(w).split(/[\s,·]+/)).filter(w => !pw(w) && !pw(w.replace(/(이랑|랑|에서|에|의|은|는|이|가|도)$/, '')) && !/^(아파트|시세|전세|매매|월세)/.test(w)).map(flat),
      /* 동 이름 뒤에 붙은 나머지(신시가지·동일하이빌)를 사용자가 적었으면 그 단지를 말한 것 */
      ext = !isP && !all.some(w => w.indexOf(flat(c0)) >= 0) && toks.some(w => { const z = flat(c0), r = z.slice(flat(w).length); return z.indexOf(flat(w)) === 0 && r.length > 0 && !(r.length > 1 && left.some(x => x.indexOf(r.slice(0, 2)) >= 0)); });
      /* 동네를 물었는데 앞 답에 나온 단지 하나로 답함('여기 의정부시 민락동이야' → '여기 30평대는'에 호반베르디움1차): 가장 최근에 말한 것이 단지인지 동네인지 */
      const talk = (() => { const C0 = flat(c0); for (const w of words) { const f = flat(w); if (f.indexOf(C0) >= 0 || String(w).split(/[\s,·?!.]+/).map(z => flat(z.replace(/(아파트|이랑|랑|에서|에|의|은|는|이|가|도)$/, ''))).some(z => z.length > 1 && !pw(z) && C0.indexOf(z) >= 0)) return ''; if (/(단지|번째|첫|둘|그거|그건|그중|방금|위에|이거|저거|추천|제일|가장|그\s*아파트|이\s*아파트|\d\s*번)/.test(w)) return ''; const P0 = pl0(w).find(z => (z.codes || []).length); if (P0) return P0.dong || P0.name; } return ''; })();
      if (!isP && !ext && talk) return stop('name_place', `사용자는 '${c0}'을(를) 말하지 않았고 '${talk}' 동네를 물었어요 — 앞 답에 나온 단지 하나로 대신하지 마세요. area_trades(그 지역·그 동, 말한 면적, 전세·월세면 deal rent)로 부르세요`);
      if (isP || ext) { const S = state(o, 'apt'), L = S.area && !S.area.off ? S.area.v.filter(z => z.args) : []; return stop('name_place', `${isP ? `'${c0}'은(는) 단지 이름이 아니라 지역 이름이에요` : `사용자는 '${c0}'(이)라는 단지를 말하지 않았어요 — 동 이름이 앞에 붙은 다른 단지예요`}. 동네 시세를 물은 것이니 area_trades(그 지역·그 동${L.length === 1 ? `, ${JSON.stringify(L[0].args)}` : ''}, 전세·월세면 deal rent)로 부르세요`); } } }
    const nmZ = z => z.dong || z.name, wide = (z, more) => { scope = `이 자료는 ${P.name} 전체 값이에요 — '${nmZ(z)}' 값이라고 쓰지 말고, ${nmZ(z)}만의 값은 없다고 밝히세요`; show = more || `${P.name} 전체 값이에요 — ${nmZ(z)}만의 값은 이 자료에 없어요.`; };
    /** 사용자는 동까지 말했는데 시·군·구로 부름: 동 칸이 있으면 동을 넣게, 없으면 동을 지원하는 도구로, 그런 도구가 없으면 넓은 값이라고 밝힘 */
    const narrow = z => { if (!z || !z.dong || P.dong || !overlap(P, z) || a.near || (a.dongs && a.dongs.length)) return null; /* 넓게 보자는 말은 이번 질문에 실제로 있거나(그 동 이름 자체는 근거가 아님), 앞에서 이미 넓은 범위로 보던 중일 때만('만촌동' 다음 '상가는 얼마야'를 수성구 전체로 답하던 것) */
      if (src === 'wider' && said && flat(said).indexOf(flat(z.dong)) < 0 && (quoted(said, [o.now]) || o.lastWide)) { wide(z, `${z.dong}${jo(z.dong, '을', '를')} 포함한 ${P.name} 전체 값이에요.`); return null; }
      if (o.hasDong || !a.region) return stop('place_dong', `지금 이야기하는 곳은 '${z.dong}'이에요 — ${o.hasDong ? 'dong 을 넣어' : 'q 에 그 동 이름을 넣어'} 다시 부르세요(사용자가 더 넓게 보자고 했으면 place_src=wider 와 함께 place_said 에 넓게 보자고 한 이번 말을 그대로)`);
      if (name === 'price_trend') return stop('place_scope', `price_trend 는 시·군·구까지만 있어 '${z.dong}'만의 오름·내림은 답하지 못해요 — area_trades(kind apt, region '${P.name}', dong '${z.dong}')의 1년 전 비교(yoy)로 답하세요. 이미 받았으면 그 값으로 바로 답하세요`);
      wide(z); return null; };
    /* 이번 말에 적었지만 빼라고 한 곳('만촌동 말고')은 '이번에 말한 곳'이 아님 */
    const nameOut = p => { if (!p) return false; const s = String(o.now || ''), L = [p.dong, String(p.name || '').split(/\s+/).pop()].filter(Boolean); for (const nm of p.dong ? [p.dong] : L) { let k = s.indexOf(nm), c = 0, neg = 0; while (k >= 0) { c++; if (isOut(s.slice(k + nm.length))) neg++; k = s.indexOf(nm, k + nm.length); } if (c) return c === neg; } return false; };
    if (P && nameOut(P)) return stop('place_out', `사용자가 '${P.dong || P.name}'은(는) 빼라고 했어요 — 그곳은 조회하지 말고 달라고 한 곳으로 부르거나, 어느 곳인지 짧게 물어보세요`);
    const NOW = pl(o.now).filter(p => !p.amb && (p.codes || []).length && !nameOut(p)), hit = (L, p) => L.some(z => overlap(p, z)), same = (p, z) => (p.codes || []).length === 1 && (z.codes || []).length === 1 && p.codes[0] === z.codes[0], n0 = NOW[0] || null, sq = said ? solve(o.place(said)) : null;
    const inNow = !!P && hit(NOW, P);
    if (src === 'here' && !(inNow && quoted(said, [o.now]))) { if (!o.here) return stop('need_place', "사용자가 지금 있는 곳을 물었는데 집예보는 그 위치를 받지 못했어요. 앞 대화나 관심 지역으로 짐작하지 말고, 지금 어느 동네인지 한 문장으로 자연스럽게 물어보세요");
      const h = o.place(o.here); if (P && h && !overlap(P, h)) return stop('place_conflict', `사용자가 지금 있는 곳은 '${o.here}'이에요 — 그곳으로 다시 부르세요`); }
    else if (rt && (P || a.region)) {
      let q = inNow ? NOW.find(z => overlap(P, z)) : null;
      if (!inNow) {
        /* 이번 질문에 적힌 곳이 언제나 먼저. 그곳을 이미 조회했으면 앞 지역은 견주려고 부른 것 */
        const didNow = (o.did || []).some(x => { const d = o.place(x); return d && hit(NOW, d); });
        /* 앞 대화에서 말한 곳이면 출처 칸을 now 로 적었어도 견주려고 부른 것('방금 본 양산이랑 비교하면'의 김해 — 막힌 채 '자료 없음'으로 답하던 것) */
        const old0 = !!P && words.slice(1).some(w => pl(w).some(z => !z.amb && overlap(P, z))); if (didNow && src === 'now' && old0) src = 'before';
        if (n0 && P && !(didNow && src === 'before')) return stop('place_conflict', `이번 질문에 '${NOW.map(z => z.name).join("'·'")}'이(가) 있어요 — 그곳부터 부르세요(앞 지역과 견주는 질문이면 그다음에 앞 지역도 부르세요)`);
        if (src === 'none') return stop('need_place', '사용자가 말하지 않은 지역으로 조회하려 했어요. 지역이 필요하면 어느 지역인지 물어보고, 필요 없으면 지역 없이 부르세요');
        /* 동 이름만 말한 이어 묻기('만촌동은?'): 가장 최근에 말한 시·군·구 안의 그 동이면 맞는 조회 */
        const dongIn = x => !!(P && P.dong && flat(x).indexOf(flat(P.dong)) >= 0), gu = (() => { for (const w of words) { const L = pl(w).filter(z => !z.amb && (z.codes || []).length); if (L.length) return L; } return []; })();
        /* 이번 말에 지역이 없으면 가장 최근에 말한 곳이 지금 이야기하는 곳. 더 앞의 곳은 이번 말이 '어느 앞의 곳'인지 가리키고 그곳이 맞을 때만(#982) — 같은 인자로 되풀이해도 열리지 않음.
           견줌이면 최근 곳을 먼저 조회한 뒤에만 앞의 곳(뜻을 잘못 읽어도 지금 이야기하는 곳이 답에서 빠지지 않음) */
        if (P && !n0 && !dongIn(o.now) && src !== 'here') {
          const eq = (p, z) => !!p && overlap(p, z) && (!z.dong || !p.dong || dn(z.dong) === dn(p.dong)), nmOf = L => [...new Set(L.map(z => z.dong || z.name))], G = []; for (const w of words.slice(1)) { const L = pl(w).filter(z => z.amb || (z.codes || []).length); if (L.length && !G.some(g => L.every(z => g.L.some(y => eq(z, y))))) G.push({ L, w }); }
          const at = G.findIndex(g => g.L.some(z => eq(P, z)) || dongIn(g.w)), W0 = G.length ? placeWant(o.now, G.length, o) : null, outN = G.map((g, i) => (g.L.every(nameOut) ? i : -1)).filter(i => i >= 0), W = !outN.length ? W0 : W0 && W0.ok ? (outN.forEach(i => W0.ok.delete(i)), W0.ok.size ? { ok: W0.ok, cmp: W0.ok.size > 1 } : { ask: 1 }) : W0 || (outN[0] === 0 ? (G.length === 2 ? { ok: new Set([1]) } : { ask: 1 }) : { ok: new Set([0]) }), names = L => `'${nmOf(L.flatMap(g => g.L)).join("'·'")}'`, no = msg => stop('place_latest', msg);
          if (W && W.ask) return no(`사용자가 말한 곳이 어디인지 분명하지 않아요(대화에 나온 곳: ${names(G)}) — 조회하지 말고 어느 곳인지 짧게 물어보세요`);
          if (W && !W.ok.has(at)) return no(`사용자가 이번에 달라고 한 곳은 ${names(G.filter((g, i) => W.ok.has(i)))}이에요 — ${rt}은(는) 아니에요. 그곳으로 다시 부르세요`);
          if (!W && G.length && at !== 0) { const nm = nmOf(G[0].L); return no(`가장 최근에 이야기한 곳은 ${names(G.slice(0, 1))}이에요. ` + (nm.length === 1 ? `이번 말에 그 전의 곳(${rt})을 가리키는 말이 없으니 '${nm[0]}'으로 조회하세요. 여러 곳을 견주는 질문인지 분명하지 않으면 짧게 물어보세요` : '어느 곳인지 짧게 물어보세요')); }
          /* 견줌이면 최근 곳부터(뜻을 잘못 읽어도 지금 이야기하는 곳이 답에서 빠지지 않음) */
          if (W && W.cmp && at !== 0 && W.ok.has(0) && !(o.did || []).some(x => { const d = o.place(x); return G[0].L.some(z => eq(d, z)) || nmOf(G[0].L).some(n => flat(x).indexOf(flat(n)) >= 0); })) return no(`여러 곳을 견주는 질문이에요 — ${names(G.slice(0, 1))}부터 조회하고, 그다음에 ${names(G.filter((g, i) => i && W.ok.has(i)))}을 조회하세요`); }
        const told = L => !!P && L.some(w => pl(w).some(z => !z.amb && (P.dong ? overlap(P, z) && (z.dong || !dongIn(w) ? !!z.dong : true) : overlap(P, z) && !z.dong)));
        if (dongIn(o.now) && gu.some(z => same(P, z))) q = P;
        else if (src === 'wider' && quoted(said, [o.now]) && words.slice(1).some(w => pl(w).some(z => !z.amb && overlap(P, z)))) q = P;
        else if ((src === 'before' || src === 'wider') && (told(words.slice(1)) || words.slice(1).some((w, i) => dongIn(w) && words.slice(i + 1).some(y => pl(y).some(z => !z.amb && same(P, z)))))) q = P;
        else {
          if (src !== 'now' && src !== 'before' && src !== 'wider') return stop('place_src', "place_src(now·before·here·none)와 place_said(지역을 말한 사용자 글 그대로)를 넣어 다시 부르세요");
          if (!quoted(said, src === 'now' ? [o.now] : words.slice(1))) return stop('place_said', `place_said '${said}'이(가) ${src === 'now' ? '이번 질문' : '앞 대화의 사용자 말'}에 없어요 — 사용자가 쓴 글자를 그대로 옮기거나, 말한 적이 없으면 물어보세요`);
          q = sq; if (!q && flat(rt).indexOf(flat(said)) < 0) return stop('place_said', `place_said '${said}'은(는) 지역·역·단지 이름이 아니에요 — 지역을 말한 글자를 옮기고, 말한 적이 없으면 물어보세요`); } }
      /* 여러 곳에 있는 이름: 가장 최근에 말한 분명한 곳(시·도 또는 시·군·구) 안이면 그곳 */
      if (q && q.amb && P) { const cx = words.map(w => pl(w).filter(z => !z.amb)).find(L => L.length) || []; if (cx.some(z => overlap(P, z))) q = P; }
      if (solved && inNow) show = [show, solved].filter(Boolean).join(' ');
      if (q && q.amb) return stop('place_many', `'${said || q.name}'은(는) 여러 곳에 있어요(${q.amb.slice(0, 5).join(', ')} 등) — 하나를 골라 조회하지 말고 어느 곳인지 짧게 물어보세요`);
      /* 이번 말에 지역이 없으면 지금 이야기하는 곳(가장 최근에 말한 곳)의 동 — '송도동은?' 뒤 '그 동네 올랐나'에 연수구 전체로 답하던 것 */
      if (q && P) { const cur = inNow ? q : (() => { for (const w of words.slice(1)) { const L = pl(w); if (L.length) return L.find(z => overlap(P, z)) || null; } return q; })(); const nr = narrow(q.dong ? q : cur); if (nr) return nr; }
      if (q && P && !overlap(P, q)) return stop('place_conflict', `사용자가 말한 '${said}'은(는) ${q.name}인데 ${P.name}(으)로 조회하려 했어요 — 사용자가 말한 곳으로 다시 부르세요`, { said, got: rt }); }
    /* 부동산 종류: 사용자가 말한 종류나 바로 앞에서 본 종류와 다르면 한 번 확인(땅 이야기에서 아파트 표로 말없이 바뀌던 것). 프로그램이 종류를 바꿔 넣지 않음 — 바꿔 물은 것인지는 AI 가 읽어 kind_changed 로 */
    { const kOf = x => (o.kinds ? o.kinds(x) : []).map(k => KIND[k] || k), TK = kindOfTool(name, a, kOf), K0 = TK.length ? state(o, '').kind : null, last = (o.lastKinds || []).filter(Boolean), okK = K0 ? K0.v.concat(K0.now ? [] : last) : last, g = k => KG[k] || k;
      if (TK.length && okK.length && !TK.some(k => okK.some(z => g(z) === g(k)))) { const ko = L => [...new Set(L)].map(k => KINDKO[k] || k).join('·');
        if (args1.kind_changed !== 'y') return stop('kind_conflict', `지금 이야기하는 부동산 종류는 ${ko(okK)}인데 ${ko(TK)} 자료를 부르려 했어요 — ${ko(okK)}을(를) 다루는 도구로 다시 부르세요(그런 자료가 없으면 없다고 밝히기). 사용자가 ${ko(TK)}(으)로 바꿔 물은 것이 분명하면 kind_changed=y 를 넣어 다시 부르세요`);
        show = [show, `앞에서 이야기한 ${ko(okK)}${jo(ko(okK), '이', '가')} 아니라 ${ko(TK)} 자료예요.`].filter(Boolean).join(' '); scope = [scope, `${ko(okK)}이(가) 아니라 ${ko(TK)} 자료예요 — 첫 문장에 종류를 밝히세요`].filter(Boolean).join(' · '); } }
    /* 역을 묻지 않았는데 가까운 역을 찾음('지금 있는 데서 가까운 아파트' → '민락동이야'에 기준 단지를 되묻던 것) */
    if (name === 'near_station' && !a.station) { const ST = /지하철|전철|호선|역세권|환승|(?:^|\s)역(?=$|[\s까은이을에과?.,])|(?<!지|구|권|광|영|현|전)역\s*(?:까지|에서|이랑|근처|가까|거리|이름|어디)/, L = o.pending ? words.slice(0, 2) : words.slice(0, 1); if (!L.some(w => ST.test(w))) return stop('use_tool', "사용자가 역을 묻지 않았어요 — 물은 것(가까운 아파트·집 시세)에 답하세요. 동네 아파트는 area_trades(kind apt, 그 동)로 부르고, 기준 단지를 되묻지 마세요"); }
    /* 꼬마빌딩 이야기인지: 이번 말에 건물을 가리키는 말이 있으면 그 말대로('건물은 얼마에 팔려?'는 통건물 전체), 없으면 앞 말을 이어받음 */
    const KKM = /꼬마\s*빌딩|꼬빌/, kkomaQ = KKM.test(o.now) || (!/건물|빌딩|사옥|상가|땅|토지|공장|아파트|빌라|오피스텔/.test(o.now) && KKM.test((o.before || []).slice(-3).join(' ')));
    if (name === 'area_trades' && a.kind === 'building' && /꼬마/.test(String(a.use || '')) && !kkomaQ) { delete a.use; scope = [scope, '꼬마빌딩이 아니라 통건물 전체를 물어 전체 통건물로 조회했어요'].filter(Boolean).join(' · '); }
    if (name === 'nonres_rank' && a.kkoma === 'y' && !kkomaQ) delete a.kkoma;
    /* 땅에는 임대수익률 자료가 없음 — 도구를 바꿔 부르며 헤매지 않고 그렇게 답하게 */
    if (DATA.test(name) && a.kind === 'land' && /수익률|월세\s*수익|임대\s*수익/.test(o.now)) return stop('no_metric', '땅에는 임대수익률 자료가 없어요(땅 거래에는 월세가 없음) — 다른 지역과 견주거나 되묻지 말고, 앞에서 본 그 땅에는 수익률 자료가 없다고 바로 답하세요. 건물·상가·오피스텔의 수익률은 볼 수 있다고 한 문장으로 알려 주세요');
    /* 꼬마빌딩은 규모·금액 기준이 있는 말 — 통건물 전체 값(서초구 119억)을 꼬마빌딩 시세로 답하던 것. AI 가 기준 칸을 비웠으면 한 번 알림(값은 AI 가 넣은 칸으로만) */
    if ((name === 'comm_price' && a.type !== 'shop' || name === 'market_lookup' && /꼬마|건물|빌딩/.test(String(a.q || ''))) && kkomaQ) return stop('kkoma', "이 도구에는 꼬마빌딩 기준(금액·연면적)이 없어 통건물 전체 값이 나와요 — area_trades(kind building, use '꼬마빌딩')로 부르세요");
    if (name === 'area_trades' && a.kind === 'building' && !/꼬마/.test(String(a.use || '') + String(a.other || '')) && !a.price_min && !a.price_max && !a.area_under && !a.area_max && kkomaQ && !/전체/.test(String(a.use || ''))) return stop('kkoma', "사용자가 꼬마빌딩을 물었어요 — use 에 '꼬마빌딩'을 넣어 다시 부르세요(지역에 맞는 금액·연면적 기준으로 걸러 가운데값을 내요). 통건물 전체를 물은 것이면 use 에 '통건물 전체'");
    if (name === 'nonres_rank' && args1.want === 'level' && !/^(rent|jeonse)$/.test(String(a.kind || ''))) return stop('use_tool', '얼마인지(가격 수준)를 물었어요 — 순위 표에는 가운데값이 없어요. area_trades 를 같은 지역·종류로 불러 가운데값·건수·기간으로 답하세요');
    if (name === 'oneroom_rent' && !quoted(String(args1.room_said || '').trim(), words)) return stop('use_tool', `사용자가 원룸·투룸이라고 말하지 않았어요 — 33㎡ 이하만 본 값을 전체 값처럼 쓰지 않게, area_trades(kind ${state(o, '').kind && state(o, '').kind.v.indexOf('offi') >= 0 ? 'offi' : 'villa'}, deal rent, lease wolse)로 같은 지역을 부르세요`);
    if (name === 'region_lease' && a.mode === 'rank') scope = [scope, '이 표는 전세가율이 높은 순서예요 — 수익률 순위가 아니므로 이 표에서 수익률 1위를 고르지 마세요'].filter(Boolean).join(' · ');
    /* 가격 범위: 사용자가 말한 금액 근처도, 앞 조회에 나온 값도 아니면 넣지 않음. 앞 조회 값이면 무엇의 값인지 그대로 밝힘. 한 금액에 딱 맞추면 거의 언제나 0건이라 폭을 두게 */
    if (o.money) { const KEYS = ['price_min', 'price_max'].concat(name === 'budget_search' ? [] : []).filter(k => +a[k] > 0); if (KEYS.length) { const UM = words.flatMap(w => o.money(w)).filter(v => v > 0), by = v => UM.some(u => v >= u * 0.6 && v < u * 2), from = v => (o.source ? o.source(v) : ''), pt = +a.price_min > 0 && near(a.price_min, a.price_max), f = pt ? from(+a.price_min) : '';
      if (pt) return stop('price_point', `가격을 ${koM(a.price_min)} 하나로만 잡으면 그 금액과 똑같은 거래만 찾아 거의 언제나 0건이에요 — 비슷한 가격이면 price_min·price_max 를 위아래 20%로 벌려 다시 부르세요${f ? `. 이 금액은 '${f}'의 값이에요 — 다른 것의 가격이라고 쓰지 마세요` : ''}`);
      KEYS.forEach(k => { const v = +a[k]; if (by(v)) return; const mid = +a.price_min > 0 && +a.price_max > 0 ? (+a.price_min + +a.price_max) / 2 : v, f1 = from(mid) || from(v) || from(v / 0.8) || from(v / 0.9) || from(v / 1.2) || from(v / 1.1); if (f1) { scope = [...new Set([scope, `가격 범위는 앞에서 본 '${f1}'의 값을 기준으로 잡은 것이에요 — 그렇게 밝히세요`].filter(Boolean))].join(' · '); return; } delete a[k]; scope = [...new Set([scope, '사용자가 말하지 않은 가격 범위는 빼고 조회했어요'].filter(Boolean))].join(' · '); }); } }
    /* '비슷한 가격'은 늘 같은 길·같은 폭으로(세 번 물으면 세 번 다른 도구·폭이던 것 — 1/2 실제 AI): 가격으로 거르는 도구에 기준 값의 위아래 20% */
    if (name === 'market_lookup' && /(억|만\s*원|가격대|비슷)/.test(String(a.q || ''))) return stop('use_tool', '이 도구는 가격으로 거르지 못해요 — 아파트·빌라·오피스텔·단독 매매는 budget_search(deal sale, kind, min·max), 전세는 budget_search(deal jeonse), 상가·건물·땅은 area_trades(kind, region)로 부르세요. 비슷한 가격의 범위는 프로그램이 앞에서 본 값으로 넣어요');
    if (name === 'budget_search' && o.source && a.deal !== 'wolse' && +a.max > 0) { const at = [+a.max, +a.max / 1.1, +a.max / 1.2, +a.min || 0, (+a.min || 0) / 0.9, (+a.min || 0) / 0.8].map(v => Math.round(v)).find(v => v > 0 && !words.some(w => (o.money ? o.money(w) : []).some(m => near(m, +a.max))) && o.source(v)); if (at) { a.min = Math.round(at * 0.8); a.max = Math.round(at * 1.2); scope = [scope, `앞에서 본 '${o.source(at)}' 값 ${koM(at)}의 위아래 20%(${koM(a.min)}~${koM(a.max)})로 찾았어요 — 답에 이 범위를 밝히세요`].filter(Boolean).join(' · '); show = [show, `비슷한 가격은 앞에서 본 ${koM(at)}의 위아래 20%인 ${koM(a.min)}~${koM(a.max)}으로 봤어요.`].filter(Boolean).join(' '); } }
    /* 전세가율·수익률 통계의 면적: 대화에서 지금 유효한 면적을 이어받음(말하지 않은 면적은 넣지 않음). 같은 질문에 59㎡·전체·84㎡ 로 답이 갈리던 것. 어느 면적인지 답에 밝힘 */
    if (name === 'region_lease' && a.mode !== 'rank') { const S = state(o, a.kind), L = S.area && !S.area.off ? S.area.v.filter(z => z.args) : [], had = a.area; delete a.area;
      if (L.length === 1 && o.area) { const m = areaM2(L[0], o, a.kind); if (m) { a.area = Math.round(m); show = [show, `앞에서 말한 ${L[0].said.trim()} 기준(전용 ${Math.round(a.area * 0.85)}~${Math.round(a.area * 1.15)}㎡)이에요.`].filter(Boolean).join(' '); } }
      else if (had && L.length > 1) a.area = had; if (!a.area) show = [show, '면적을 가리지 않은 전체 기준이에요.'].filter(Boolean).join(' '); }
    if (name === 'recent_trades' && a.danji) { const S = state(o, 'apt'), L = S.area && !S.area.off ? S.area.v.filter(z => z.args) : []; if (L.length === 1) { const m = areaM2(L[0], o, 'apt'); if (m && !(+a.area > 0 && Math.abs(+a.area - m) <= Math.max(4, m * 0.08))) a.area = Math.round(m); } }
    /* 면적·거래·기간: 조건표대로 */
    if (name === 'area_trades' || name === 'market_lookup') { const ml = name === 'market_lookup', kindQ = ml ? ((o.kinds ? o.kinds(a.q) : []).map(k => KIND[k] || k)[0] || '') : a.kind, S0 = state(o, kindQ);
      const S = ml ? S0 : state(o, a.kind), F = AREA.concat(['pyeong', 'py', 'py_min', 'py_max']), L = S.area && !S.area.off ? S.area.v : [], M = S.months ? S.months.v : [], D = S.deal ? S.deal.v : [], names = L.map(z => z.said.trim()).join(' · ');
      if (L.some(z => z.mix)) return stop('area_mix', `사용자가 공급면적과 전용면적(또는 평과 ㎡)을 섞어 범위를 말했어요(${names}) — 한쪽 기준으로 바꿔 조회하지 말고, 공급면적과 전용면적 가운데 어느 기준으로 볼지 물어보세요`);
      if (L.some(z => z.clash)) return stop('area_clash', `사용자가 말한 면적(${names})은 아래 끝이 위 끝보다 커서 맞는 집이 없어요 — 조회하지 말고 범위를 어떻게 볼지 사용자에게 물어보세요`);
      if (ml) { if (L.length) return stop('area_need', `이 도구는 면적을 가려 찾지 못해요 — ${/전세가?율/.test(String(o.now || '')) ? '전세가율은 region_lease 로 지역마다 따로 부르세요(면적을 가리지 않은 지역 통계라고 답에 밝히기)' : `사용자가 말한 면적(${names})은 area_trades 로 조회하세요`}`);
        if (M.length && !(M.length === 1 && M[0] === 3)) return stop('months', `사용자가 말한 기간(${M.join('·')}개월)을 이 도구는 고르지 못해요 — area_trades 로 조회하세요`);
        const d = dealTok(a.q)[0] || 'sale'; if (D.length && D.indexOf(d) < 0 && (!kindQ || RENTABLE[kindQ])) return stop('deal', `사용자가 묻는 거래는 ${D[0] === 'rent' ? '전세·월세' : '매매'}예요 — q 에 그 거래를 쓰거나 area_trades 로 다시 부르세요`); }
      else { delete a.area_free; const put = z => { F.forEach(k => { delete a[k]; }); Object.assign(a, z.args); }, eq = z => { const Q = o.area, A0 = a.kind === 'apt' ? z.args : null; if (A0 && (A0.py || A0.pyeong || A0.py_min || A0.py_max)) return ['py', 'pyeong', 'py_min', 'py_max'].every(k => (A0[k] == null ? a[k] == null : +a[k] === A0[k])) || (A0.py && +a.pyeong === A0.py) || (A0.pyeong && +a.py === A0.pyeong); if (a.py != null || a.pyeong != null || a.py_min != null || a.py_max != null) return false; const x = Q.rangeOf(a, UNK[a.kind] || a.kind), y = Q.rangeOf(z.args, UNK[a.kind] || a.kind); return !!x && !!y && Math.abs(x.lo - y.lo) < 1.01 && Math.abs(x.hi - y.hi) < 1.01; };
        if (L.length === 1) put(L[0]); else if (L.length > 1) { const z = L.filter(eq); if (z.length !== 1) return stop('area_need', `사용자가 말한 면적이 여럿이에요(${names}) — 면적마다 따로 부르세요: ${L.map(y => JSON.stringify(y.args)).join(' / ')}`); put(z[0]); }
        else if (!(S.size && F.some(k => a[k] != null))) F.forEach(k => { delete a[k]; });   // 말한 적 없는 면적은 넣지 않음
        if (D.length && (S.deal.now || RENTABLE[a.kind]) && D.indexOf(a.deal || 'sale') < 0) a.deal = D[0]; else if (!RENTABLE[a.kind] && a.deal === 'rent' && !(D.length && S.deal.now)) delete a.deal;   // 전월세 자료가 없는 종류에 앞의 전세를 끌고 오지 않음
        if (M.length === 1) a.months = M[0]; else if (M.length > 1) { if (M.indexOf(+a.months) < 0) return stop('months', `사용자가 말한 기간은 ${M.join('개월·')}개월이에요 — 기간마다 months 를 넣어 따로 부르세요`); } else if (!S.periodWord) delete a.months; } }
    /* 지역 칸을 사전 이름으로: 동만('불당동')·생활권만('동탄')·넓은 시만('화성시' — 사용자는 동탄이라 말함) 온 것을 사용자가 말한 가장 좁은 곳의 '시·도 시·군·구'로. 뜻은 그대로 */
    if (typeof a.region === 'string' && a.region && P) { const one = x => x && !x.amb && (x.codes || []).length === 1, C = P.codes || [];
      const R = one(P) ? P : C.length > 1 ? [sq].concat(...words.map(pl)).find(x => one(x) && C.indexOf(x.codes[0]) >= 0) : null, g = R && o.guName ? o.guName(R.codes[0]) : '';
      if (R && g && flat(a.region) !== flat(g)) { a.region = g; if (P.dong) { if (o.hasDong) { if (!a.dong) a.dong = P.dong; } else a.region += ' ' + P.dong; } } }
    return { args: a, scope, show };
  }
  /** 두 곳이 같거나 한쪽이 다른 쪽 안에 있나(시·도 ⊃ 시·군·구). 같은 이름이 여러 곳이면(광주·중구) 그중 하나와 맞으면 됨 */
  const dn = d => String(d || '').replace(/\d+(?=[동가])/g, '').replace(/제(?=\d)/g, '').replace(/[동읍면]$/, '');
  function overlap(p, q) { const A = p.codes || [], B = q.codes || []; if (p.dong && q.dong && dn(p.dong) !== dn(q.dong) && dn(p.dong).indexOf(dn(q.dong)) !== 0 && dn(q.dong).indexOf(dn(p.dong)) !== 0) return false; if (A.length && B.length) return A.some(x => B.some(y => x === y || (x.slice(0, 4) === y.slice(0, 4) && (x[4] === '0' || y[4] === '0')))); if (p.sido && q.sido) return p.sido === q.sido; return true; }
  /* AI 에게 주는 규칙 한 장 */
  const RULE = '<조건 출처> 지역이 필요한 도구에는 place_src 와 place_said 를 늘 함께 넣으세요 — place_src: now=이번 질문에 적힘 · before=앞 대화에서 사용자가 말함 · here=사용자가 지금 있는 곳 근처를 물음 · wider=앞에서 말한 동보다 넓게(구·시 전체로) 보자고 함 · none=사용자가 지역을 말한 적 없음. place_said: 그 지역·역·단지 이름이 적힌 사용자 말 조각을 글자 그대로(예 "청담동", here·none 이면 빈 글자). 사용자가 지금 있는 곳을 물으면(여기·근처·내 주변 등 뜻으로 판단) place_src=here — 앞 대화나 관심 지역을 대신 넣지 마세요. 앞에서 말한 면적·전세/매매·기간은 사용자가 바꾸기 전까지 이어지고, 조회 결과의 면적·기간·거래 이름이 실제로 조회한 조건이에요 — 답에는 그 이름대로 쓰세요. 결과에 단지별 값이 있으면 대표값과 함께 단지 2~4곳을 짚어 설명하세요. 어느 도구가 결과를 못 내면 같은 지역·종류의 실거래(area_trades)로 이어서 보여 주고, 지역끼리 전세가율을 견줄 때는 region_lease 를 지역마다 부르세요. 도구가 조건이 맞지 않는다고 돌려주면 그 자료 없이 답하지 말고 조건을 고쳐 다시 부르거나 사용자에게 물어보세요. 결과의 lookup(0건 확인·이름을 찾지 못함·자료 없음·조회 실패)을 서로 바꿔 말하지 마세요. 제도를 물으면 기준부터 설명하고, 이미 말한 것은 다시 묻지 마세요.';
  const API = { jo, extend, check, money, factsOf, condOfCall, lookup, LOOK, VIEW, unresolved, SLOTS, KINDKO, kindOfTool, koM, DATA, overlap, RULE, PERSONAL, dealTok, periodTok, areas, state, AREA_OFF, seenAll, similar, refOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; root.JDJ_ACON = API;
})(typeof window !== 'undefined' ? window : globalThis);
