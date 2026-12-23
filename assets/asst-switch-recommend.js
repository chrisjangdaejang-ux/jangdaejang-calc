/* 기존 주택 매도 후 갈아타기 후보. 돈의 역할은 사용자 발화에서 읽고 후보는 기존 매매 실거래 도구로 찾는다. */
(function (root) {
  'use strict';

  const SWITCH = /(갈아타|옮겨|옮기|이사)/;
  const RECOMMEND = /(어디|추천|후보|찾아|골라|알아봐)/;
  const SELL = /(매도|처분|팔(?:고|아서|면|아야|까|려고|아도)|판다면|판다고|팔았|팔집)/;
  const TAX_ASK = /(세금|양도세|취득세).{0,14}(얼마|계산|어떻|알려|다시)/;
  const OTHER_KIND = /(빌라|오피스텔|상가|건물|다가구|단독|토지|전세|월세)/;
  const ACTION = {
    '남은 대출 반영': ['debt', '지금 집을 팔면서 갚아야 할 주택담보대출 잔액이 얼마인가요? 없으면 “0원”이라고 알려 주세요.'],
    '희망 지역·출퇴근지': ['region', '어느 지역에서 볼까요? 출퇴근이 중요하면 “강남구에서 삼성역까지 30분”처럼 알려 주세요.'],
    '원하는 면적': ['area', '원하는 전용면적을 알려 주세요. 예를 들면 “전용 84㎡”라고 적으시면 돼요.']
  };
  const QUICK = [...Object.keys(ACTION), '추가 대출 없이 보기'].map(s => ['^ai:' + s, s]);
  const flat = t => String(t || '').replace(/\s/g, '');

  function inputs(users, G) {
    const state = {};
    for (const raw of users) {
      const text = flat(raw);
      if (/(?:매도|매각|집을?파는)(?:계획)?(?:는|은)?(?:취소|안해|안할|안하기로)|안팔(?:게|아|기로)|팔지않기로/.test(text)) {
        delete state.sale;
        state.cancelled = true;
      }
      if (/(팔고받은|매도대금|판돈).{0,15}포함|(?:포함된|포함한).{0,10}(?:현금|가진돈)/.test(text)) state.included = true;
      if (/(매도대금|판돈).{0,10}(?:제외|미포함|포함안)|(?:매도대금|판돈)(?:과는|은)?별도/.test(text)) state.included = false;

      let clean = raw;
      for (const m of G.moneys(raw).reverse()) {
        const end = m.i + m.s.length;
        const correction = /^\s*(?:원\s*)?(?:이|가)?\s*(?:아니고|아니라|말고)\s*,?\s*/.exec(raw.slice(end));
        if (correction) clean = clean.slice(0, m.i) + clean.slice(end + correction[0].length);
      }
      for (const m of G.moneys(clean)) {
        const before = flat(clean.slice(Math.max(0, m.i - 22), m.i)).split(/[,;.!?]/).pop();
        const after = flat(clean.slice(m.i + m.s.length, m.i + m.s.length + 30)).split(/[,;.!?]/)[0];
        if (/(?:매도예정(?:가|가격)|매도가(?:격)?|팔(?:집)?(?:가격|값)|예상매도(?:가|가격)|판값)(?:은|는|이|가|를|을|:)?$/.test(before)
          || /^(?:원)?(?:정도|쯤)?(?:에|를|을)?(?:받고|받아서)?(?:내|기존|지금)?(?:아파트|주택|집)?(?:을|를)?(?:팔(?:고|아서|면|아도|예정|려고|기로|까|아요|았)|판다면|판다고|매도|처분)/.test(after)) {
          state.sale = m.v;
          delete state.cancelled;
        } else if (/(?:현금|가진돈|모은돈|자기자금|여윳돈)(?:은|는|이|가|도|을|를)?$/.test(before)
          || /^(?:원)?(?:정도)?(?:현금|자기자금)(?:이|은|는)?(?:있|보유)/.test(after)) state.cash = m.v;
        else if (/(?:살집)?(?:예산|상한)(?:은|는|이|가)?(?:최대|약)?$/.test(before)) state.cap = m.v;
        else if (/(?:남은|갚을|주택담보)?대출(?:잔액)?(?:은|는|이|가)?$/.test(before)
          && /(?:남은대출|갚을대출|담보대출|대출잔액)/.test(before + after)) state.debt = m.v;
        else if (/(?:양도소득세|양도세)(?:은|는|이|가)?(?:약)?$/.test(before) && !/[?？]|얼마|계산/.test(raw)) state.tax = m.v;
      }
      if (/(남은대출|담보대출|대출잔액)(?:은|는|이|가)?(?:없|0원)/.test(text)) state.debt = 0;
    }
    return state;
  }

  function usersOf(info) {
    return Array.isArray(info.users) && info.users.length ? info.users : (info.turns || []).filter(t => t.r === 'u').map(t => t.t);
  }

  function requested(t, history) {
    if (TAX_ASK.test(t) || OTHER_KIND.test(t) || /대출\s*갈아타/.test(t)) return false;
    if (SWITCH.test(t) && RECOMMEND.test(t) && SELL.test(t)) return true;
    const recent = history.slice(-8);
    if (SWITCH.test(t) && RECOMMEND.test(t) && recent.some(s => SELL.test(s))) return true;
    return recent.some(s => SWITCH.test(s) && RECOMMEND.test(s)) && RECOMMEND.test(t);
  }

  function qualify(t, index, Rank) {
    const place = String(t).replace(/(?:목적지|출근지|직장)은?\s*[가-힣A-Za-z0-9]+역/g, '')
      .replace(/[가-힣A-Za-z0-9]+역(?:까지|으로|에서|로|은|는)?/g, '');
    return Rank.regionOf(place, index);
  }

  function scopeResidence(t, history) {
    const question = history[history.length - 1] || '';
    return /^(?:네[, ]*|응[, ]*)?(?:실거주|직접\s*거주)(?:를|는)?\s*했(?:어|습니다|어요|는데)[.!]?$/.test(t)
      && SELL.test(question) && /(양도세|양도소득세|세금)/.test(question)
      && !/(?:실거주|거주)[^.!?]{0,9}\d+\s*(?:년|개월)|\d+\s*년[^.!?]{0,9}(?:실거주|거주)/.test(question);
  }

  async function answer(t, info, hst, E, Tools) {
    const G = E.G, Rank = root.JDJ_ARANK || (typeof require === 'function' ? require('./asst-rank.js') : null);
    const index = E.ix, history = usersOf(info);
    if (!info.btn && scopeResidence(t, history)) {
      return {
        msgs: [{ who: 'bot', hy: { kind: 'ask',
          t: '실제로 거주하셨군요. 그 집에서 몇 년 몇 개월 사셨나요?',
          why: '앞 계산은 거주 기간을 넣기 전의 예시예요. 실제로 사신 기간을 알려 주시면 양도세를 다시 계산해 드릴게요.',
          quick: [['^ai:그럼 매도하고 어디로 갈아타면 좋을까?', '갈아타기 후보 먼저 보기']]
        } }], hst: null, trace: { provider: 'local', live: false, tools: [] }
      };
    }
    const previous = hst && hst.goal === 'switch_recommend' && Date.now() - hst.at < 2 * 3600e3 ? hst : null;
    const action = previous ? ACTION[t] : null;
    const noLoan = previous && t === '추가 대출 없이 보기';
    if (!G || !Rank || !index || !E.L || !(!info.btn && (requested(t, history) || action || noLoan || (previous && previous.field)))) return null;

    const state = inputs(history.slice(-20).concat(t), G);
    if (state.cancelled || !state.sale) return null;
    const saved = previous ? previous.search : {};
    const response = (hy, search = saved, field = '') => ({
      msgs: [{ who: 'bot', hy }], hst: { goal: 'switch_recommend', at: Date.now(), search, field },
      trace: { provider: 'local', live: false, tools: hy.tbl ? ['budget_search'] : [] }
    });
    if (action) return response({ kind: 'ask', t: action[1] }, saved, action[0]);

    const money = G.moneys(t);
    if (previous && previous.field === 'debt') {
      if (money.length === 1) state.debt = money[0].v;
      else if (/^(없|0\s*원)/.test(t)) state.debt = 0;
    }
    if (state.debt == null && saved.debt != null) state.debt = saved.debt;

    const areaMatch = /(?:전용\s*)?(\d{2,3})\s*(?:㎡|제곱(?:미터)?|m2)/i.exec(t);
    const area = areaMatch ? Number(areaMatch[1]) : (previous && previous.field === 'area' && /^\d{2,3}$/.test(t) ? Number(t) : saved.area);
    const commuteMatch = /([가-힣A-Za-z0-9]+역)(?:까지|으로|로|에서|은|는)?\s*(?:대중교통\s*)?(?:(\d{1,3})\s*분|출퇴근|통근)/.exec(t);
    const commute = commuteMatch ? commuteMatch[1] : saved.commute;
    const minutes = commuteMatch ? Number(commuteMatch[2] || 40) : saved.minutes;
    const areaTarget = qualify(t, index, Rank);
    if (areaTarget && areaTarget.kind === 'amb') return response({ kind: 'ask', t: '같은 이름의 지역이 여러 곳에 있어요. 시·도와 구를 함께 알려 주세요.' }, saved, 'region');
    const home = history.slice().reverse().map(u => qualify(u, index, Rank)).find(r => r && r.kind !== 'amb');
    const region = areaTarget ? areaTarget.name : saved.region || (home && home.name) || '서울';
    const search = { debt: state.debt, area, commute, minutes, region };

    if (previous && previous.field === 'debt' && state.debt == null) return response({ kind: 'ask', t: ACTION['남은 대출 반영'][1] }, search, 'debt');
    if (previous && previous.field === 'area' && !areaMatch && area === saved.area) return response({ kind: 'ask', t: ACTION['원하는 면적'][1] }, search, 'area');
    if (previous && previous.field === 'region' && !areaTarget && !commuteMatch) return response({ kind: 'ask', t: ACTION['희망 지역·출퇴근지'][1] }, search, 'region');

    const won = Tools.won;
    const saleCost = E.L.brokerSale(state.sale).broker;
    const available = Math.floor(state.included ? (state.cash || 0) : state.sale + (state.cash || 0) - saleCost - (state.debt || 0) - (state.tax || 0));
    let low = 0, high = Math.max(0, Math.min(state.cap || Infinity, available));
    while (low < high) {
      const price = Math.ceil((low + high) / 2);
      const costs = E.L.costDetail(price, { own: 'none' }, !area || area > 85);
      if (price + costs.total <= available) low = price;
      else high = price - 1;
    }
    const max = low;
    const deductions = [`매도 중개보수 예시 ${won(Math.round(saleCost))}`];
    if (state.debt != null) deductions.push(`남은 대출 ${won(state.debt)}`);
    if (state.tax != null) deductions.push(`알려 주신 양도세 ${won(state.tax)}`);
    const basis = [
      state.included
        ? `말씀하신 현금 ${won(state.cash || 0)}에 매도대금이 포함돼 한 번만 반영했어요.`
        : `보유 현금 ${won(state.cash || 0)} + 매도 예정가 ${won(state.sale)}에 ${deductions.join(', ')} 항목을 반영했어요.`,
      !state.included && (state.debt == null || state.tax == null) ? `${[state.debt == null && '남은 대출', state.tax == null && '양도세'].filter(Boolean).join('·')}는 금액을 확인하면 차감해요.` : '',
      '먼저 팔고 추가 대출 없이 사는 경우예요. 새 집은 일반 1주택 취득비용과 중개보수를 반영한 검색용 상한으로 봐 주세요.'
    ].filter(Boolean).join(' ');
    const tip = '조건을 알려주시면 그 조건으로 다시 추천해 드릴게요.';
    if (!(max > 0)) return response({ kind: 'ai', t: '매도 후 지금 주신 조건에서 새 집에 쓸 수 있는 금액이 남지 않아요.\n\n' + basis, quick: QUICK }, search);
    const args = { deal: 'sale', kind: 'apt', region, max, n: '3', sort: 'best' };
    if (area) args.area = area;
    if (commute) { args.commute_to = commute; args.commute_max = minutes; }
    const result = await Tools.run({ id: 'switch-recommend', tool: 'budget_search', args }, E);
    if (!result || !result.ok) {
      const reason = result && result.ask && result.ask.t || result && result.value && result.value.head || '지금 실거래 자료를 불러오지 못했어요.';
      return response({ kind: 'ai', t: reason + '\n\n' + basis + '\n\n' + tip, quick: QUICK }, search);
    }

    const v = result.value;
    const regions = areaTarget || saved.region || home;
    const opening = `${regions ? '' : '희망 지역을 아직 말씀하지 않으셔서 '}${region}에서 검색용 상한 약 ${won(max)}으로 실거래 후보 ${v.total}곳 중 ${v.items.length}곳을 먼저 골랐어요.`;
    return response({
      kind: 'ai', t: opening + '\n\n놓치기 쉬운 점: ' + basis + '\n\n어떤 조건으로 더 좁혀 볼까요?',
      cond: { sum: [`보유 현금 ${won(state.cash || 0)}`, `매도 예정가 ${won(state.sale)}`] },
      tbl: {
        cap: `${region} 갈아타기 후보 · 최근 실거래 기준`,
        head: ['단지', '전용', '거래가(중간값)', '비교 기준'],
        rows: v.items.map(item => [`${item.dong} ${item.apt}`, `${item.area}㎡`, won(item.price), item.commute ? `통근 약 ${item.commute}분` : `6개월 ${item.trades6}건`]),
        hrefs: v.items.map(item => item.detail)
      },
      asOf: [result.asOf].filter(Boolean), src: result.src, quick: QUICK
    }, search);
  }

  /** engine #333 처분 B3 — 데이터 도구 switch_recommend(외부 AI 가 질문을 이해해 인자로 부름): 판 값·현금·남은 대출·양도세 → 새 집 검색 상한(취득비용·중개보수 반영) → 실거래 후보(budget_search)
      a: { sale(만 원, 필수), cash, debt, tax, included('y' 현금에 판 돈 포함), cap, region, area, commute_to, commute_max } */
  async function tool(a, E, Tools) {
    a = a || {}; const won = Tools.won, sale = +a.sale || 0;
    if (!(sale > 0)) return { ok: false, why: 'need', need: ['sale'], ask: { t: '지금 집을 얼마에 팔 예정인가요?' } };
    if (!E || !E.L || !E.L.brokerSale || !E.L.costDetail) return { ok: false, why: 'nodata' };
    const cash = +a.cash || 0, debt = a.debt != null && a.debt !== '' ? +a.debt : null, tax = a.tax != null && a.tax !== '' ? +a.tax : null, included = a.included === 'y';
    const area = +a.area > 0 ? +a.area : null, cap = +a.cap > 0 ? +a.cap : Infinity;
    const saleCost = E.L.brokerSale(sale).broker;
    const available = Math.floor(included ? cash : sale + cash - saleCost - (debt || 0) - (tax || 0));
    let low = 0, high = Math.max(0, Math.min(cap, available));
    while (low < high) { const price = Math.ceil((low + high) / 2), costs = E.L.costDetail(price, { own: 'none' }, !area || area > 85); if (price + costs.total <= available) low = price; else high = price - 1; }
    const max = low, costs = max > 0 ? E.L.costDetail(max, { own: 'none' }, !area || area > 85) : null;
    const assume = ['먼저 팔고 추가 대출 없이 사는 경우(새 집 1주택 취득)', debt == null ? '남은 대출은 말씀하지 않아 0원으로 봤어요' : '', tax == null ? '양도세는 말씀하지 않아 빼지 않았어요' : '', included ? '말씀하신 현금에 판 돈이 들어 있다고 보고 한 번만 셈했어요' : ''].filter(Boolean);
    const calcView = { title: '갈아타기 예산(새 집 검색 상한)', inputs: [{ label: '판 값', value: won(sale) }].concat(cash ? [{ label: '가진 현금', value: won(cash) }] : []),
      result: { label: '새 집 상한(취득비용 포함해 맞춤)', value: won(max) },
      rows: (included ? [{ label: '쓸 수 있는 돈(현금 — 판 돈 포함)', value: won(cash) }] : [{ label: '판 값', value: won(sale) }, { label: '가진 현금', value: won(cash) }, { label: '매도 중개보수', value: '-' + won(Math.round(saleCost)) }].concat(debt ? [{ label: '남은 대출', value: '-' + won(debt) }] : [], tax ? [{ label: '양도세', value: '-' + won(tax) }] : []))
        .concat([{ label: '쓸 수 있는 돈', value: won(available) }], costs ? [{ label: '새 집 취득세·중개보수 등', value: won(Math.round(costs.total)) }] : [], [{ label: '새 집 상한', value: won(max) }]) };
    const base = { ok: true, value: { head: max > 0 ? `팔고 옮길 때 새 집 검색 상한 약 ${won(max)}(쓸 수 있는 돈 ${won(available)}에서 취득비용 빼고)` : '이 조건으로는 새 집에 쓸 돈이 남지 않아요', max, available, calcView, items: [], total: 0 },
      basis: [`쓸 수 있는 돈 = ${included ? '현금(판 돈 포함)' : `판 값 ${won(sale)} + 현금 ${won(cash)} − 매도 중개보수 ${won(Math.round(saleCost))}${debt ? ` − 남은 대출 ${won(debt)}` : ''}${tax ? ` − 양도세 ${won(tax)}` : ''}`} = ${won(available)}`, '새 집 상한 = 가격 + 취득세·중개보수 등이 쓸 수 있는 돈 안에 드는 최대 가격'], assume };
    if (!(max > 0)) return base;
    const args = { deal: 'sale', kind: 'apt', region: String(a.region || '서울'), max, n: '5', sort: 'best' };
    if (area) args.area = area; if (a.commute_to) { args.commute_to = String(a.commute_to); args.commute_max = +a.commute_max || 40; }
    const r = await Tools.run({ id: 'switch-recommend', tool: 'budget_search', args }, E);
    if (!r || !r.ok || !r.value) { base.value.note = (r && r.value && r.value.head) || (r && r.ask && r.ask.t) || '실거래 후보를 찾지 못했어요'; return base; }
    const v = r.value;
    base.value.items = (v.items || []).slice(0, 5).map(x => ({ dong: x.dong, apt: x.apt, area: x.area, price: x.price, commute: x.commute, trades6: x.trades6 }));
    base.value.total = v.total; base.value.rows = base.value.items.map(x => `${x.dong} ${x.apt} 전용 ${x.area}㎡ 최근 거래 중간값 ${won(x.price)}${x.commute ? ` · 통근 약 ${x.commute}분` : ` · 6개월 ${x.trades6}건`}`);
    base.value.head += ` — ${args.region} 실거래 후보 ${v.total}곳 중 ${base.value.items.length}곳`;
    base.asOf = r.asOf; base.src = r.src;
    base.tbl = { cap: `${args.region} 갈아타기 후보 — 최근 실거래 중간값 · 상한 약 ${won(max)} · 추천 순`, head: ['단지', '전용', '거래가(중간값)', '비교 기준'],
      rows: base.value.items.map(x => [`${x.dong} ${x.apt}`, `${x.area}㎡`, won(x.price), x.commute ? `통근 약 ${x.commute}분` : `6개월 ${x.trades6}건`]), hrefs: (v.items || []).slice(0, 5).map(x => x.detail) };
    return base;
  }

  const api = { inputs, usersOf, requested, answer, tool };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.JDJ_SWITCH_RECOMMEND = api;
})(typeof window !== 'undefined' ? window : globalThis);
