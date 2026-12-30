/* 내 비서 도구 층 — '고민 해결 길잡이'(solve/) 계산기 15종을 AI 도구로 · engine #333 v2 도구 층(도구 층 담당, 대표 12/24 08:49)
   지금까지 이 계산은 calc_card·consult_topic 처럼 '질문 문장을 정규식으로 읽는' 규칙 도구로만 닿았어요(문장 해석이 틀리면 계산도 틀림).
   이제 AI 가 값을 인자로 넘기면 길잡이 화면(solve/)의 showResult 와 '같은 해법(guide-core solve)·같은 환경(guide.js env)'으로 계산해요 — 새 계산식 없음.
     전월세   lease_calc   : jeonse_safety(보증금 안전) · wolse_compare(전세 vs 월세) · rent_raise(인상 5% 상한) · lease_renew(갱신요구 기간) · lease_contract_check(최우선변제) · rent_to_buy(전세 살다 집 사기)
     사고팔기 deal_calc    : broker_fee(중개보수) · move_schedule(이사·잔금 일정) · first_home(생애최초 혜택) · policy_loan(정책대출 자격·한도) · switch_order(먼저 팔까 살까)
     세금 일정 taxrule_calc : temp_two_house(일시적 2주택 처분 기한) · one_house_exempt(1주택 비과세 요건 날짜) · gift_when(증여 시점 비교) · rental_biz(임대사업자 의무기간)
   필수 입력 계약: 화면이 반드시 묻는 칸(기본값·선택 칸 아님) + 결과를 뒤집는 칸(STRICT — 예: 보증금 안전의 선순위 채권·지역)이 없으면 계산하지 않고
     { ok:false, why:'need', need:[칸], ask:{ t: 화면 질문 그대로, why } } — AI 가 되묻게. 화면 기본값(def)으로 채운 칸은 assume 에 밝혀요.
   인자 모양(종류·선택지)은 assets/guide/scenarios.json 의 칸 정의와 같아야 해요 — tools/tool-screen-equiv-test.js 가 어긋나면 실패.
   브라우저 window.JDJ_XSOLVE · node require. */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  /* 계산 이름 → 길잡이 고민 id · 묻는 칸(화면 ask 순서) · 꼭 필요한 칸(화면 필수 + STRICT) */
  const CALC = {
    jeonse_safety: { id: 'deposit_safe', ask: ['htype', 'dep', 'kb', 'pub', 'senior', 'region'], must: ['htype', 'dep', 'senior', 'region'], oneOf: [['pub', 'kb']] },
    wolse_compare: { id: 'wolse_conv', ask: ['dep', 'wdep', 'wrent', 'jrate'], must: ['dep', 'wdep', 'wrent'] },
    rent_raise: { id: 'rent_raise', ask: ['dep', 'wrent'], must: ['dep'] },
    lease_renew: { id: 'jeonse_renew', ask: ['end', 'dep'], must: ['end', 'dep'] },
    lease_contract_check: { id: 'contract_check', ask: ['dep', 'szone'], must: ['dep', 'szone'] },
    rent_to_buy: { id: 'rent_to_buy', ask: ['dep', 'cash', 'income', 'region', 'lrate'], must: ['dep', 'cash', 'income', 'region'] },
    broker_fee: { id: 'broker_fee', ask: ['deal', 'amt', 'wrent'], must: ['deal', 'amt'], when: { wrent: a => a.deal === 'wolse' } },
    move_schedule: { id: 'move_time', ask: ['deal', 'amt', 'mdate', 'size'], must: ['deal', 'amt', 'mdate', 'size'] },
    first_home: { id: 'first_home', ask: ['price', 'region', 'over85'], must: ['price', 'region'] },
    policy_loan: { id: 'special_loan', ask: ['price', 'region', 'income', 'own', 'kids', 'newly', 'baby', 'dual', 'over85'], must: ['price', 'region', 'income', 'own'] },
    switch_order: { id: 'switch_order', ask: ['region', 'newreg', 'newprice', 'income', 'debt', 'lrate'], must: ['region', 'newreg', 'newprice', 'income'] },
    temp_two_house: { id: 'temp2', ask: ['acq', 'newd', 'oa', 'na', 'pre'], must: ['acq', 'newd'] },
    one_house_exempt: { id: 'exempt', ask: ['region', 'acq', 'adj', 'rs', 'salep'], must: ['acq', 'rs'], oneOf: [['region', 'adj']] },
    gift_when: { id: 'gift_when', ask: ['rel', 'value', 'pub', 'prior', 'gdebt', 'region', 'donorone'], must: ['rel', 'value', 'pub', 'region'] },
    rental_biz: { id: 'rental_biz', ask: ['rtype', 'regd', 'rkind', 'rstate'], must: ['rtype', 'regd', 'rkind', 'rstate'] }
  };
  /* 칸 모양 — scenarios.json q 와 같음(시험이 대조). def = 화면 기본값 */
  const SLOT = {
    htype: { type: 'choice', opts: ['apt', 'offi', 'villa', 'house'] }, dep: { type: 'money' }, kb: { type: 'money' }, pub: { type: 'money' }, senior: { type: 'money', def: 0 }, region: { type: 'region' },
    wdep: { type: 'money' }, wrent: { type: 'money' }, jrate: { type: 'num' }, end: { type: 'date' }, szone: { type: 'choice', opts: ['seoul', 'over', 'metro', 'etc'] },
    cash: { type: 'money' }, income: { type: 'money' }, lrate: { type: 'num', def: 4 }, deal: { type: 'choice', opts: ['sale', 'jeonse', 'wolse'] }, amt: { type: 'money' },
    mdate: { type: 'date' }, size: { type: 'choice', opts: ['s', 'h', 'l'] }, price: { type: 'money' }, over85: { type: 'yesno', def: 'n' },
    own: { type: 'choice', opts: ['none', 'first', 'one', 'multi'] }, kids: { type: 'choice', opts: ['0', '1', '2', '3'], def: '0' }, newly: { type: 'yesno', def: 'n' }, baby: { type: 'yesno', def: 'n' }, dual: { type: 'yesno', def: 'n' },
    newreg: { type: 'region' }, newprice: { type: 'money' }, debt: { type: 'money', def: 0 },
    acq: { type: 'date' }, newd: { type: 'date' }, oa: { type: 'yesno3' }, na: { type: 'yesno3' }, pre: { type: 'yesno', def: 'n' }, adj: { type: 'yesno3' }, rs: { type: 'date' }, salep: { type: 'money' },
    rel: { type: 'choice', opts: ['spouse', 'child', 'minor', 'parent', 'relative'] }, value: { type: 'money' }, prior: { type: 'money', def: 0 }, gdebt: { type: 'money', def: 0 }, donorone: { type: 'yesno', def: 'n' },
    rtype: { type: 'choice', opts: ['s4', 'l8', 'l10', 's6'] }, regd: { type: 'date' }, rkind: { type: 'yesno' }, rstate: { type: 'choice', opts: ['keep', 'auto', 'self'] }
  };
  const ISO = /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  /* AI 인자 → 화면 칸 값(만 원 숫자 · 'y'/'n' · 날짜 · 지역 객체) */
  const yn = v => v === true || /^(y|yes|예|네|true|1)$/i.test(String(v)) ? 'y' : v === false || /^(n|no|아니요|아니오|false|0)$/i.test(String(v)) ? 'n' : '';
  function regionObj(code, name, E) {
    const L = (E && E.sggList) || [], c = /^\d{5}$/.test(String(code || '')) ? String(code) : '';
    if (c) { const g = L.find(x => x.code === c); return g ? { code: g.code, name: g.name, sido: g.sido, short: g.short } : null; }
    if (!name) return null;
    const X = (E && E.ADT) || root.JDJ_ADATA || req('./asst-data-tools.js'), IX = E && E.ix;
    const r = X && X.regionOf ? X.regionOf({ region: String(name) }, E, IX) : null;
    if (r && r.code) { const g = L.find(x => x.code === r.code); return g ? { code: g.code, name: g.name, sido: g.sido, short: g.short } : { code: r.code, name: r.name, sido: r.sido, short: '' }; }
    return null;
  }
  function toSlots(calc, a, E) {
    const C = CALC[calc], s = {}, filled = [], bad = [];
    C.ask.forEach(k => {
      const sp = SLOT[k]; let v = a[k];
      if (sp.type === 'region') { const code = k === 'region' ? a.code : a.new_code, nm = k === 'region' ? a.region : a.new_region; if (code || nm) { const r = regionObj(code, nm, E); if (r) s[k] = r; else bad.push(k); } return; }
      if (v == null || v === '') { if (sp.def != null && C.must.indexOf(k) < 0) { s[k] = sp.def; filled.push(k); } return; }   // 꼭 필요한 칸(STRICT)은 화면 기본값으로도 채우지 않음
      if (sp.type === 'yesno') { const y = yn(v); if (y) s[k] = y; else bad.push(k); return; }
      if (sp.type === 'yesno3') { const y = yn(v); s[k] = y || null; return; }   // 모름 → null(화면의 '?' 와 같음)
      if (sp.type === 'date') { const t = String(v); if (ISO.test(t)) s[k] = t; else if (k === 'rs' && /^(acq|none)$/.test(t)) s[k] = t; else bad.push(k); return; }
      if (sp.type === 'choice') { const t = String(v); if (sp.opts.indexOf(t) >= 0) s[k] = t; else bad.push(k); return; }
      if (sp.type === 'money' || sp.type === 'num') { const n = +v; if (isFinite(n) && n >= 0) s[k] = n; else bad.push(k); return; }
    });
    if (s.rs === 'acq') s.rs = s.acq || null;   // 화면 빠른 단추 '산 날부터 쭉 살았어요'
    if (s.rs === 'none') delete s.rs;            // '안 살았어요' — 화면처럼 칸을 비움
    return { s, filled, bad };
  }
  const QT = { region: '어느 지역(시·군·구)인가요?', newreg: '새로 살 집은 어느 지역(시·군·구)인가요?' };
  function missOf(calc, a, s) {
    const C = CALC[calc], miss = C.must.filter(k => s[k] == null && !(k === 'rs' && a.rs === 'none'));
    Object.keys(C.when || {}).forEach(k => { if (C.when[k](s) && s[k] == null) miss.push(k); });
    (C.oneOf || []).forEach(g => { if (g.every(k => s[k] == null)) miss.push(g[0]); });
    return miss;
  }
  async function run(group, a, E) {
    const calc = a.calc; if (!CALC[calc] || GROUP[calc] !== group) return { ok: false, why: 'args', bad: ['calc'] };
    const C = CALC[calc], G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'); if (!G || !G.solve) return { ok: false, why: 'nosolver' };
    const { s, filled, bad } = toSlots(calc, a, E);
    if (bad.length) return { ok: false, why: 'args', bad, tool: group };
    const miss = missOf(calc, a, s);
    /* 화면 환경: 브라우저는 길잡이 화면과 같은 env(guide.js solveEnv), node 시험은 넘겨준 E */
    const GU = root.JDJ_GUIDE && root.JDJ_GUIDE.solveEnv ? root.JDJ_GUIDE : null;
    let sc = ((E && E.SC) || []).find(x => x.id === C.id), D = E && E.D, E2 = E;
    if (GU && !(E && E.solveDirect)) { try { const S = await GU.solveEnv(C.id, s); if (S) { sc = S.sc; D = S.D; E2 = Object.assign({}, S.E, { today: (E && E.today) || S.E.today }); } } catch (e) {} }
    if (!sc) { const J = req('./guide/scenarios.json'); D = D || J; sc = J && J.sc ? J.sc.find(x => x.id === C.id) : null; }
    if (!sc) return { ok: false, why: 'nosolver' };
    const qOf = k => (D && D.q && D.q[k] && D.q[k].t) || QT[k] || k;
    /* 전세가율 바로 계산(3회차 x06 '매매 2억 전세 1억 9천이면 위험해?' — 선순위 채권을 되묻거나 '건물을 고르면'으로 끝나 95%를 말하지 않던 것):
       사용자가 매매가(kb)와 보증금(dep)을 말했으면 보증금 ÷ 매매가를 먼저(같은 건물 실거래가 아니라 말씀하신 값 기준이라고 밝힘) — 80% 이상 주의 · 90% 이상 위험 신호(깡통전세 기준, 14-4-1) */
    const jr = calc === 'jeonse_safety' && +s.dep > 0 && +s.kb > 0 ? (() => { const pct = Math.round(+s.dep / +s.kb * 1000) / 10, wn = v => (G && G.won ? G.won(v) : (v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? ' ' + (v % 10000).toLocaleString('ko-KR') + '만' : ''} 원` : `${v.toLocaleString('ko-KR')}만 원`));
      const lv = pct >= 90 ? '위험 신호' : pct >= 80 ? '주의' : '보통';
      return { pct, lv, k: `전세가율(보증금 ÷ 말씀하신 매매가) · ${lv}`, v: `${pct}%`, s: `보증금 ${wn(+s.dep)} ÷ 매매가 ${wn(+s.kb)}${pct >= 90 ? ' — 90% 이상이면 집값이 조금만 내려도 보증금을 다 돌려받기 어려워요(깡통전세 위험)' : pct >= 80 ? ' — 80% 이상이면 주의가 필요해요' : ''} · 같은 건물 실거래가가 아니라 말씀하신 값 기준` }; })() : null;
    /* 12/29 전국 조합 시험(engine #367 ② 전세 안전 — MX001 부산진·MX017 달서·MX031 달성): 공시가격·선순위를 몰라 되묻기만 하고 '지금 할 확인'(다른 세입자 보증금·계약 전 반환보증 가입 확인·채권최고액·확정일자)이 빠져
       일반 AI보다 못함 → 전세 안전 점검 화면의 '다음 할 일'(jsafe-core todoOf — 같은 글) 핵심만 함께 줌. 판정·권유 없음, 확인 방법만 */
    const ckNow = calc === 'jeonse_safety' ? (() => { const J = root.JDJ_JSAFE || req('./jsafe-core.js'); if (!J || !J.todoOf) return null;
      const kd = ({ apt: 'a', villa: 'v', offi: 'o', house: 'd' })[String(s.htype || '')] || 'a', T = J.todoOf({ kind: kd }), pick = ['reg', 'prior', 'hug', 'move', 'bld', 'tax'];
      const L = pick.map(id => T.find(x => x.id === id)).filter(Boolean).map(x => ({ t: x.t, s: x.s, where: x.ln, url: /^https?:/.test(x.href || '') ? x.href : '' }));
      return L.length ? { items: L, before: '계약금을 보내기 전에 확인해요. 반환보증 가입 가능 여부는 계약 전에 미리 알아보고, 가입이 안 되면 계약을 없던 일로 하고 계약금을 돌려받는다는 특약을 넣는 방법이 있어요. 등기부 채권최고액은 실제 남은 대출보다 크게 잡혀 있을 수 있어요.', use: '값이 없어 계산을 못 해도 "알려 주세요"로만 끝내지 말고, 이 확인 목록(check_now — 전세 안전 점검 화면과 같은 글) 가운데 사용자 상황(단독·다가구면 먼저 들어온 세입자 보증금, 집주인이 법인이면 등기부 소유자·법인 명의 계좌)에 맞는 것을 먼저 말한 뒤 필요한 값을 물으세요' } : null; })() : null;
    if (miss.length) return Object.assign({ ok: false, why: 'need', need: miss.slice(0, 3), ask: { key: miss[0], t: qOf(miss[0]) } }, jr || ckNow ? { value: Object.assign(jr ? { jeonse_ratio: { pct: jr.pct, level: jr.lv, say: `${jr.k}: ${jr.v} (${jr.s})` }, use: '되묻기 전에 이 전세가율을 먼저 말하세요(선순위 채권은 위험을 더 키울 수 있어 이어서 확인)' } : {}, ckNow ? { check_now: ckNow } : {}) } : {});
    const r = G.solve(sc, Object.assign({}, s, { facts: {} }), E2);
    if (!r || r.err) return { ok: false, why: 'fail', tool: group };
    if (r.need && r.need.length) return Object.assign({ ok: false, why: 'need', need: r.need.slice(0, 3), ask: { key: r.need[0], t: qOf(r.need[0]) } }, ckNow ? { value: { check_now: ckNow } } : {});
    const nums = (r.nums || []).map(n => ({ k: n.k, v: n.v, s: n.s || '' }));
    /* 화면 계산(nums·head)은 그대로 두고(고민 해결 화면과 같은 답 — tool-screen-equiv), 말씀하신 값 기준 전세가율은 따로 칸에 */
    return { ok: true, value: Object.assign(jr ? { jeonse_ratio: { pct: jr.pct, level: jr.lv, say: `${jr.k}: ${jr.v} (${jr.s})` }, use: '답 첫머리에 jeonse_ratio(말씀하신 매매가 기준 전세가율)를 먼저 말하세요' } : {}, { calc, head: r.head, nums, ex: r.ex || '', steps: (r.steps || r.todo || []).slice ? (r.steps || r.todo || []).slice(0, 6) : [] }),
      basis: [r.head].concat(nums.slice(0, 5).map(n => `${n.k}: ${n.v}${n.s ? ` (${n.s})` : ''}`)), asOf: r.asOf || (E2 && E2.today ? `계산일 ${E2.today}` : ''),
      assume: filled.map(k => `${qOf(k)} → 화면 기본값 '${SLOT[k].def}'로 계산했어요`).concat(r.note ? [r.note] : []),
      src: (r.src || []).map(k => typeof k === 'string' ? { t: (D && D.src && D.src[k] && (D.src[k].t || D.src[k].nm)) || k, url: (D && D.src && D.src[k] && D.src[k].url) || '' } : k), screen: `solve/?q=${C.id}` };
  }
  const GROUP = {};
  const G3 = { lease_calc: ['jeonse_safety', 'wolse_compare', 'rent_raise', 'lease_renew', 'lease_contract_check', 'rent_to_buy'], deal_calc: ['broker_fee', 'move_schedule', 'first_home', 'policy_loan', 'switch_order'], taxrule_calc: ['temp_two_house', 'one_house_exempt', 'gift_when', 'rental_biz'] };
  Object.keys(G3).forEach(g => G3[g].forEach(c => { GROUP[c] = g; }));
  /* AI 도구 인자(만 원·y/n·YYYY-MM-DD·지역은 code 5자리 또는 region 이름) */
  const ARG = { money: { type: 'money' }, num: { type: 'int', min: 0, max: 30, dec: 1 }, date: { type: 'when' }, yesno: { type: 'enum', opts: ['y', 'n'] }, yesno3: { type: 'enum', opts: ['y', 'n', 'u'] } };
  const ZERO = { senior: 1, wrent: 1, debt: 1, prior: 1, gdebt: 1, wdep: 1, cash: 1 };   // 0 이 뜻 있는 금액 칸(선순위 채권 없음·전세·빚 없음) — money 는 0 을 받지 않아 int 로
  function argsOf(g) {
    const A = { calc: { type: 'enum', req: 1, opts: G3[g] } };
    G3[g].forEach(c => CALC[c].ask.forEach(k => {
      const sp = SLOT[k];
      if (sp.type === 'region') { if (k === 'region') { A.code = { type: 'code' }; A.region = { type: 'str', max: 40 }; } else { A.new_code = { type: 'code' }; A.new_region = { type: 'str', max: 40 }; } return; }
      A[k] = sp.type === 'choice' ? { type: 'enum', opts: sp.opts } : k === 'rs' ? { type: 'str', max: 12 } : ZERO[k] ? { type: 'int', min: 0, max: 9999999 } : Object.assign({}, ARG[sp.type]);
    }));
    return A;
  }
  const DEFS = {
    lease_calc: { t: '전월세 계산(보증금 안전·전세 vs 월세·인상 상한·갱신 기간·최우선변제·전세 살다 집 사기)', d: '전월세 계산. calc: jeonse_safety·wolse_compare·rent_raise·lease_renew·lease_contract_check·rent_to_buy. 금액 만 원·날짜 YYYY-MM-DD·지역 code/region. 빠지면 ask 로 되물음.',
      args: argsOf('lease_calc'), run: (a, E) => run('lease_calc', a, E) },
    deal_calc: { t: '사고팔기 계산(중개보수·이사/잔금 일정·생애최초 혜택·정책대출 자격·먼저 팔까 살까)', d: '사고팔기 계산. calc: broker_fee·move_schedule·first_home·policy_loan·switch_order(새 집 지역 new_code/new_region). 금액 만 원. 빠지면 ask 로 되물음.',
      args: argsOf('deal_calc'), run: (a, E) => run('deal_calc', a, E) },
    taxrule_calc: { t: '세금 날짜·조건 계산(일시적 2주택 처분 기한·1주택 비과세 요건 날짜·증여 시점·임대사업자 의무기간)', d: '세금 날짜·조건. calc: temp_two_house·one_house_exempt(rs 전입일·acq·none)·gift_when·rental_biz. 금액은 transfer_tax·gift_tax.',
      args: argsOf('taxrule_calc'), run: (a, E) => run('taxrule_calc', a, E) }
  };
  const API = { DEFS, CALC, SLOT, G3, GROUP, toSlots, missOf, run, regionObj };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XSOLVE = API;
})(typeof window !== 'undefined' ? window : globalThis);
