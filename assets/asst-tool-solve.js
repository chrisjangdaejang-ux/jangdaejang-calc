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
    if (miss.length) return { ok: false, why: 'need', need: miss.slice(0, 3), ask: { key: miss[0], t: qOf(miss[0]) } };
    const r = G.solve(sc, Object.assign({}, s, { facts: {} }), E2);
    if (!r || r.err) return { ok: false, why: 'fail', tool: group };
    if (r.need && r.need.length) return { ok: false, why: 'need', need: r.need.slice(0, 3), ask: { key: r.need[0], t: qOf(r.need[0]) } };
    const nums = (r.nums || []).map(n => ({ k: n.k, v: n.v, s: n.s || '' }));
    return { ok: true, value: { calc, head: r.head, nums, ex: r.ex || '', steps: (r.steps || r.todo || []).slice ? (r.steps || r.todo || []).slice(0, 6) : [] },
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
    lease_calc: { t: '전월세 계산(보증금 안전·전세 vs 월세·인상 상한·갱신 기간·최우선변제·전세 살다 집 사기)', d: 'calc: jeonse_safety(htype·dep·senior·pub 또는 kb·지역) · wolse_compare(dep 전세 보증금·wdep·wrent 월세, jrate) · rent_raise(dep, wrent) · lease_renew(end 만기일·dep) · lease_contract_check(dep·szone seoul/over/metro/etc) · rent_to_buy(dep·cash·income·지역, lrate). 금액 만 원, 날짜 YYYY-MM-DD, 지역은 code(5자리) 또는 region 이름. 빠진 필수 값은 도구가 되물을 말(ask)을 줘요. 길잡이 화면과 같은 계산.',
      args: argsOf('lease_calc'), run: (a, E) => run('lease_calc', a, E) },
    deal_calc: { t: '사고팔기 계산(중개보수·이사/잔금 일정·생애최초 혜택·정책대출 자격·먼저 팔까 살까)', d: 'calc: broker_fee(deal sale/jeonse/wolse·amt 거래 금액·월세면 wrent) · move_schedule(deal·amt·mdate 잔금일·size s/h/l) · first_home(price·지역, over85) · policy_loan(price·지역·income 부부 합산·own, kids 0~3·newly·baby·dual·over85) · switch_order(지역 code/region·new_code/new_region 새 집 지역·newprice·income, debt 연 원리금·lrate). 금액 만 원. 빠진 필수 값은 되물을 말을 줘요. 길잡이 화면과 같은 계산.',
      args: argsOf('deal_calc'), run: (a, E) => run('deal_calc', a, E) },
    taxrule_calc: { t: '세금 날짜·조건 계산(일시적 2주택 처분 기한·1주택 비과세 요건 날짜·증여 시점·임대사업자 의무기간)', d: 'calc: temp_two_house(acq 지금 집 산 날·newd 새 집 잔금일, oa·na 조정대상지역 y/n/u, pre 2026.8.3 전 계약 y) · one_house_exempt(acq·rs 전입일(산 날부터 살았으면 acq, 안 살았으면 none)·지역 또는 adj, salep) · gift_when(rel·value 시가·pub 공시가격·지역, prior·gdebt·donorone) · rental_biz(rtype s4/l8/l10/s6·regd 등록일·rkind 아파트 y/n·rstate keep/auto/self). 금액 양도세는 transfer_tax, 증여세 금액만은 gift_tax.',
      args: argsOf('taxrule_calc'), run: (a, E) => run('taxrule_calc', a, E) }
  };
  const API = { DEFS, CALC, SLOT, G3, GROUP, toSlots, missOf, run, regionObj };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XSOLVE = API;
})(typeof window !== 'undefined' ? window : globalThis);
