/* engine #333 v2 도구 층 — AI 도구 결과 = 입력형 화면 계산 결과(같은 함수·같은 입력 모양, 숫자까지 같음) 동등성 시험
   대표 12/24 08:49 '기존 입력형 검색과 AI 대화형 검색에서 동일한 데이터와 계산 결과를 사용하도록'.
   화면 쪽은 각 화면 소스가 핵심 함수를 부르는 모양 그대로(tax/tax-ui.js 재산세·증여 · tax/kind-tax.js · tax/count/ · tax/cost/ · loan/refi/ · jeonse/safety(jsafe-core) · solve/ showResult · chungyak/cy-engine.js)
   도구 쪽은 assets/assistant-tools.js run()(인자 확인·정규화 포함)으로 불러 비교해요. 필수 입력이 빠지면 되묻기(need)·AI 에 넘기는 결과 6,000자 안(llm-gateway slimOf)도 확인.
   실행: node tools/tool-screen-equiv-test.js */
'use strict';
const fs = require('fs'), path = require('path'), W = p => path.join(__dirname, '..', p);
const AT = require('../assets/assistant-tools.js'), T = require('../tax/tax-engine.js'), L = require('../assets/loan-core.js'), G = require('../assets/guide-core.js'), D = require('../assets/guide/scenarios.json');
const HC = require('../tax/house-count.js'), C = require('../assets/closing-core.js'), RF = require('../assets/refi-core.js'), H = require('../assets/hug-core.js'), CY = require('../chungyak/cy-engine.js');
const XS = require('../assets/asst-tool-solve.js'), GW = require('../assets/llm-gateway.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 700) : ''); } else console.log('✓ ' + k); };
const ADJ = require('../tax/adjusted-areas.js');
const sggList = [['11440', '마포구', '서울특별시', '서울'], ['11650', '서초구', '서울특별시', '서울'], ['11680', '강남구', '서울특별시', '서울'], ['26350', '해운대구', '부산광역시', '부산'], ['41273', '안산시 단원구', '경기도', '경기'], ['45210', '김제시', '전북특별자치도', '전북'], ['36110', '세종시', '세종특별자치시', '세종'], ['48121', '창원시 의창구', '경상남도', '경남']].map(([code, name, sido, short]) => ({ code, name, sido, short }));
const E = { L, T, G, ADJ, H, CY, SC: D.sc, D, RC: require('../assets/rent-core.js'), KK: require('../assets/kk-core.js'), JS: require('../assets/jsafe-core.js'), RD: require('../assets/redev-core.js'), today: '2026-12-24', sggList, solveDirect: 1 };
const call = (tool, args) => AT.run({ id: 'x', tool, args }, E);
const slim = out => JSON.stringify({ ok: !!out.ok, why: out.why || undefined, need: out.need || undefined, value: out.value, basis: out.basis, asOf: out.asOf, assume: out.assume });
const NEW = ['property_tax', 'gift_tax', 'house_count', 'closing_costs', 'refi_calc', 'hug_check', 'lease_calc', 'deal_calc', 'taxrule_calc', 'cy_rules', 'comm_market', 'sell_settle', 'sell_order', 'family_transfer', 'market_temp', 'presale_deal', 'kkang_prob', 'oneroom_rent', 'cy_special', 'building_price', 'school_info', 'price_check', 'weekly_trend'];
let big = [];
const sz = (k, r) => { const m = slim(r).length; if (m > 6000) big.push([k, m]); };
(async () => {
  /* 0. 등록: 화면 목록·서버 허용 목록·설명/인자 크기(서버 llmTools 600자·3,000자 상한) */
  const gs = fs.readFileSync(W('tools/agent-backend.gs'), 'utf8'), m = /const LLM_TOOL_NAMES = (\[[^\]]+\])/.exec(gs), SRV = m ? eval(m[1]) : [];
  check('새 도구 23개 등록 — 화면 assistant-tools · 서버 LLM_TOOL_NAMES 둘 다', NEW.every(t => AT.NAMES.indexOf(t) >= 0 && SRV.indexOf(t) >= 0), NEW.filter(t => AT.NAMES.indexOf(t) < 0 || SRV.indexOf(t) < 0));
  const defs = GW.toolDefs(AT), dd = defs.filter(d => NEW.indexOf(d.name) >= 0);
  check('도구 설명 600자 안 · 인자 JSON 3,000자 안(넘으면 서버가 인자 없이 보냄)', dd.length === NEW.length && dd.every(d => d.description.length <= 600 && JSON.stringify(d.parameters).length < 3000), dd.map(d => [d.name, d.description.length, JSON.stringify(d.parameters).length]));
  const html = fs.readFileSync(W('assistant/index.html'), 'utf8'), ia = html.indexOf('assistant-tools.js?v=');
  check('내 비서 화면: 도구 층 파일·엔진(closing·refi·house-count)이 assistant-tools.js 보다 먼저 실림', ['asst-tool-tax.js', 'asst-tool-costs.js', 'asst-tool-solve.js', 'asst-tool-cy.js', 'asst-tool-market.js', 'comm-core.js', 'asst-tool-switch.js', 'switch-core.js', 'asst-tool-tax2.js', 'transfer-engine.js', 'temp-core.js', 'presale-core.js', 'kk-core.js', 'oneroom-core.js', 'cy-plan.js', 'exp-estimate.js', 'asst-tool-bld.js', 'villa-core.js', 'offi-core.js', 'asst-tool-school.js', 'life-view.js', 'asst-tool-check.js', 'check-core.js', 'closing-core.js', 'refi-core.js', 'house-count.js', 'hug-core.js', 'guide-core.js', 'tax-engine.js', 'loan-core.js'].every(f => { const i = html.indexOf(f + '?v='); return i > 0 && i < ia; }));

  /* 1. 인자 정규화(운영 trace: over85 true·kind house 가 인자째 버려지던 것) + ChatGPT 08:33 P0 숫자 — 5억 안산 단독 1주택 85㎡ 이하 550만 · 초과 650만 */
  const a1 = await call('acq_tax', { price: 50000, houses: 1, code: '41273', kind: 'house', over85: true }), a0 = await call('acq_tax', { price: 50000, houses: 1, code: '41273', kind: 'dandok', over85: 'n' });
  check('acq_tax: kind house→단독, over85 true→y · 5억 단독 85㎡ 초과 650만 원 / 이하 550만 원(농특세 0.2%)', a1.ok && a1.value.total === 650 && a0.ok && a0.value.total === 550, [a1.value && a1.value.total, a0.value && a0.value.total]);
  check('인자 정규화: 예/아니요만(숫자 글자는 #367 대로 거절 유지)', AT.normArg({ type: 'enum', opts: ['y', 'n'] }, '예') === 'y' && AT.normArg({ type: 'enum', opts: ['y', 'n'] }, false) === 'n' && AT.normArg({ type: 'money' }, '30000') === '30000' && AT.normArg({ type: 'enum', opts: ['a', 'b'] }, 'zz') === 'zz');

  /* 2. 재산세(주택) = tax/tax-ui.js done(): T.propertyTax({ price, one, prevPrice, prevTax }) */
  let bad = [], cnt = 0;
  for (const pub of [8000, 25000, 30000, 45000, 60000, 85000, 90000, 120000, 250000]) for (const one of ['y', 'n']) for (const [pp, pt] of [[0, 0], [Math.round(pub * 0.85), 0], [Math.round(pub * 0.8), Math.round(pub * 9)]]) {
    const r = await call('property_tax', Object.assign({ pub, one }, pp ? { prev_pub: pp } : {}, pt ? { prev_tax: pt } : {})); cnt++; sz('property_tax', r);
    const d = T.propertyTax({ price: pub * 1e4, one: one === 'y', prevPrice: pp * 1e4, prevTax: pt * 1e4 });
    if (!r.ok || r.value.total_won !== d.total || r.value.tax_won !== d.tax || r.value.urban_won !== d.urban || r.value.edu_won !== d.edu || r.value.july_won !== d.july) bad.push({ pub, one, pp, pt, tool: r.value && r.value.total_won, page: d.total, why: r.why });
  }
  check(`재산세(주택) ${cnt}개 입력: 도구 = 재산세 화면 엔진(원 단위까지)`, !bad.length, bad.slice(0, 4));
  /* 재산세(상가·건물·토지) = tax/kind-tax.js: land·farmland 면 건물값 0, landKind 기본 sep */
  bad = []; cnt = 0;
  for (const kind of ['comm', 'building', 'land', 'farmland']) for (const [b, l] of [[30000, 70000], [0, 50000], [120000, 900000], [5000, 0]]) for (const lk of [undefined, 'sep', 'gen']) {
    if (!b && !l) continue;
    const r = await call('property_tax', Object.assign({ kind }, b ? { bldg: b } : {}, l ? { land: l } : {}, lk ? { land_kind: lk } : {})); cnt++;
    const isLand = kind === 'land' || kind === 'farmland', k2 = lk || 'sep', pt = T.propTaxNonHouse({ bldg: (isLand ? 0 : b) * 1e4, land: l * 1e4, landKind: k2 }), ct = l ? T.compTaxLand({ land: l * 1e4, landKind: k2 }) : null;
    if (isLand && !l) { if (r.ok || r.need[0] !== 'land') bad.push({ kind, b, l, need: r.need }); continue; }
    if (!r.ok || r.value.total_won !== pt.total || (ct ? r.value.land_comp_tax_max !== Math.round(ct.calc / 1e4) : r.value.land_comp_tax_max !== null)) bad.push({ kind, b, l, lk, tool: r.value && r.value.total_won, page: pt.total, why: r.why });
  }
  check(`재산세(상가·건물·토지) ${cnt}개 입력: 도구 = 종류별 세금 화면(kind-tax) 엔진`, !bad.length, bad.slice(0, 4));

  /* 3. 증여세 + 증여 취득세 = tax/tax-ui.js 증여 done(): giftTax · giftAcqTax(close = CLOSE[rel]) */
  const ui = fs.readFileSync(W('tax/tax-ui.js'), 'utf8'), cm = /const CLOSE = (\{[^}]+\})/.exec(ui);
  check('증여 화면 CLOSE(배우자·직계존비속) = 도구 CLOSE', cm && JSON.stringify(eval('(' + cm[1] + ')')) === JSON.stringify(require('../assets/asst-tool-tax.js').CLOSE));
  bad = []; cnt = 0;
  for (const value of [5000, 30000, 80000, 150000, 400000]) for (const rel of ['spouse', 'child', 'minor', 'parent', 'relative', 'other']) for (const [debt, prior, marriage, skip, filed] of [[0, 0, 'n', 'n', 'y'], [Math.round(value * 0.4), 0, 'n', 'n', 'y'], [0, 3000, 'y', 'y', 'n']]) for (const [adj, donor, o85] of [['n', 'n', 'n'], ['y', 'y', 'y'], ['y', 'n', 'n']]) {
    const pub = Math.round(value * 0.65);
    const r = await call('gift_tax', { value, rel, debt, prior, marriage, skip, filed, pub, adj, donor_one: donor, over85: o85 }); cnt++; sz('gift_tax', r);
    const g = T.giftTax({ value: value * 1e4, debt: Math.min(debt, value) * 1e4, rel, prior: prior * 1e4, priorTax: 0, marriage: marriage === 'y', skip: skip === 'y', filed: filed !== 'n' });
    const t = T.giftAcqTax({ value: value * 1e4, stdPrice: pub * 1e4, debt: Math.min(debt, value) * 1e4, adj: adj === 'y', donorOne: donor === 'y', close: !!({ spouse: 1, child: 1, minor: 1, parent: 1 })[rel], over85: o85 === 'y', recvHouses: 1 });
    if (!r.ok || r.value.tax_won !== g.tax || !r.value.acq || r.value.acq.total_won !== t.total) bad.push({ value, rel, debt, adj, donor, tool: r.value && [r.value.tax_won, r.value.acq && r.value.acq.total_won], page: [g.tax, t.total], why: r.why });
  }
  check(`증여세·증여 취득세 ${cnt}개 입력: 도구 = 증여 화면 엔진(원 단위까지)`, !bad.length, bad.slice(0, 4));
  const gz = await call('gift_tax', { value: 80000, rel: 'child' });
  check('증여: 공시가격·지역이 없으면 취득세는 지어내지 않고 missing(pub·region) — 증여세는 계산', gz.ok && gz.value.acq === null && gz.value.missing.map(x => x.k).join() === 'pub,region' && gz.value.tax_won > 0, gz.value);

  /* 4. 주택 수 판정 = tax/count/ show(): HC.judge(items.map(norm), { buying }) */
  const cnt0 = fs.readFileSync(W('tax/count/index.html'), 'utf8');
  const norm = it => ({ kind: it.kind, since: it.since || 'y2021', inh: it.inh || 'no', price: it.price || 'gt3', area: it.area || 'metro', redev: it.redev === 'y', rent: it.rent === 'y', taxHome: it.taxHome || '?', live: it.live || '?', small: it.small === 'y' });
  check('주택 수 화면 norm 기본값이 시험과 같음(화면이 바뀌면 여기와 도구를 함께 고치게)', /since: it\.since \|\| 'y2021', inh: it\.inh \|\| 'no', price: it\.price \|\| 'gt3', area: it\.area \|\| 'metro'/.test(cnt0));
  bad = []; cnt = 0;
  for (const [items, list] of [['house', [{ kind: 'house' }]], ['house,presale', [{ kind: 'house' }, { kind: 'presale' }]], ['house,presale:pre0812', [{ kind: 'house' }, { kind: 'presale', since: 'pre0812' }]], ['house,ticket:h2020,offi', [{ kind: 'house' }, { kind: 'ticket', since: 'h2020' }, { kind: 'offi' }]],
    ['offi:y2021:home', [{ kind: 'offi', live: 'y' }]], ['offi:y2021:work,house', [{ kind: 'offi', live: 'n' }, { kind: 'house' }]], ['presale,presale,house', [{ kind: 'presale' }, { kind: 'presale' }, { kind: 'house' }]]]) for (const buying of ['y', 'n']) {
    const r = await call('house_count', { items, buying }); cnt++;
    const d = HC.judge(list.map(norm), { buying: buying === 'y' });
    const tv = r.ok ? r.value.taxes.map(t => [t.n, t.n_max]) : null, dv = d.taxes.map(t => [t.n, t.nMax]);
    if (JSON.stringify(tv) !== JSON.stringify(dv)) bad.push({ items, buying, tool: tv, page: dv });
  }
  check(`주택 수 판정 ${cnt}개 조합: 도구 = 주택 수 화면 판정(세금별 채 수)`, !bad.length, bad.slice(0, 4));

  /* 5. 부대비용 = tax/cost/ run(): buyCosts({ price, std, metro, own, regulated, large, discount, method, self }) · sellCosts({ price }) */
  bad = []; cnt = 0;
  for (const price of [9000, 15000, 30000, 60000, 75000, 90000, 150000, 300000]) for (const own of ['none', 'first', 'one', 'multi']) for (const [metro, reg, o85, pub, disc, self] of [['y', 'n', 'n', 0, null, 'n'], ['n', 'y', 'y', 0, null, 'y'], ['y', 'y', 'n', 1, 5.5, 'n'], ['n', 'n', 'y', 1, null, 'n']]) {
    const std = pub ? Math.round(price * 0.68) : 0;
    const r = await call('closing_costs', Object.assign({ price, own, metro, regulated: reg, over85: o85, self }, std ? { pub: std } : {}, disc != null ? { discount: disc } : {})); cnt++; sz('closing_costs', r);
    const d = C.buyCosts({ price: price * 1e4, std: std ? std * 1e4 : null, metro: metro === 'y', own, regulated: reg === 'y', large: o85 === 'y', discount: disc, method: 'e', self: self === 'y' });
    if (!r.ok || r.value.total_won !== d.total || r.value.hi_won !== d.hi || JSON.stringify(r.value.items.map(x => x.won)) !== JSON.stringify(d.items.map(x => x.v))) bad.push({ price, own, metro, reg, tool: r.value && r.value.total_won, page: d.total, why: r.why });
  }
  for (const price of [9000, 50000, 120000, 300000]) { const r = await call('closing_costs', { side: 'sell', price }), d = C.sellCosts({ price: price * 1e4 }); cnt++; if (!r.ok || r.value.total_won !== d.total) bad.push({ sell: price, tool: r.value && r.value.total_won, page: d.total }); }
  check(`부대비용 ${cnt}개 입력: 도구 = 부대비용 화면(closing-core) 항목별 원 단위까지`, !bad.length, bad.slice(0, 4));
  const cn = await call('closing_costs', { price: 60000 });
  check('부대비용: 집 수(own)가 없으면 가정하지 않고 되물음(생애최초 감면·중과로 수천만 원 차이)', !cn.ok && cn.need[0] === 'own' && /이유/.test(cn.ask.why));

  /* 6. 대출 갈아타기 = loan/refi/ run(): waitCompare({ balance, curRate, newRate, months: yrs×12, type, feeRate(0.6), elapsed, otherCost, horizon(60) }).now */
  const rh = fs.readFileSync(W('loan/refi/index.html'), 'utf8');
  check('갈아타기 화면 기본값(수수료율 0.6%·보유 5년)이 도구 기본값과 같음', /const st = \{ fee: 0\.6, hor: 60 \}/.test(rh) && /months: Math\.round\(yrs \* 12\)/.test(rh));
  bad = []; cnt = 0;
  for (const balance of [5000, 20000, 45000, 90000]) for (const [cur, nw] of [[4.8, 3.9], [3.5, 3.6], [6.2, 4.1]]) for (const years of [10, 25, 35]) for (const elapsed of [0, 14, 40]) for (const [type, fee, hor] of [[undefined, undefined, undefined], ['pr', 1.2, 36], ['bl', 0, 120]]) {
    const r = await call('refi_calc', Object.assign({ balance, cur_rate: cur, new_rate: nw, years, elapsed }, type ? { type } : {}, fee != null ? { fee_rate: fee } : {}, hor ? { horizon: hor } : {})); cnt++; sz('refi_calc', r);
    const W2 = RF.waitCompare({ balance: balance * 1e4, curRate: cur, newRate: nw, months: Math.round(years * 12), type: type || 'eq', feeRate: fee == null ? 0.6 : fee, elapsed, otherCost: 0, horizon: hor || 60 }), d = W2.now;
    if (!r.ok || r.value.net_won !== d.net || r.value.cost_won !== d.cost || r.value.break_even_months !== d.breakEven || (W2.wait ? r.value.wait.net_won !== W2.wait.net : r.value.wait !== null)) bad.push({ balance, cur, nw, years, elapsed, type, tool: r.value && r.value.net_won, page: d.net, why: r.why });
  }
  check(`대출 갈아타기 ${cnt}개 입력: 도구 = 대출 갈아타기 화면(refi-core) 손익·본전 시점·기다리면`, !bad.length, bad.slice(0, 4));
  const rn = await call('refi_calc', { balance: 30000, cur_rate: 4.5, new_rate: 3.8, years: 20 });
  check('대출 갈아타기: 대출받은 지 몇 개월(elapsed)이 없으면 되물음(3년 지나면 수수료 0원)', !rn.ok && rn.need[0] === 'elapsed');

  /* 7. 전세보증(HUG) = jsafe-core(전세 안전 점검 화면) H.check({ dep, senior, pub, kb, type, metro, months: 24 }) */
  bad = []; cnt = 0;
  for (const dep of [10000, 25000, 45000, 65000, 80000]) for (const type of ['apt', 'offi', 'villa', 'house']) for (const senior of [0, 5000, 20000]) for (const [pub, kb] of [[20000, 0], [35000, 52000], [60000, 0]]) for (const code of ['11440', '26350', '45210']) {
    const r = await call('hug_check', Object.assign({ dep, type, senior, pub, code }, kb ? { kb } : {})); cnt++; sz('hug_check', r);
    const d = H.check({ dep, senior, pub, kb, type, metro: /^(11|28|41)/.test(code), months: 24 });
    if (!r.ok || r.value.pass !== d.ok || r.value.fee_won !== d.fee || r.value.max_dep !== d.maxDep || r.value.price !== d.price) bad.push({ dep, type, senior, pub, kb, code, tool: r.value && [r.value.pass, r.value.fee_won], page: [d.ok, d.fee] });
  }
  check(`전세보증 ${cnt}개 입력: 도구 = 전세 안전 점검 화면(hug-core) 통과 여부·보증료·최대 보증금`, !bad.length, bad.slice(0, 4));
  const hn = await call('hug_check', { dep: 25000, type: 'villa', pub: 20000, code: '11440' });
  check('전세보증: 선순위 채권(senior)을 모르면 0으로 가정하지 않고 되물음(가입 여부가 뒤집힘)', !hn.ok && hn.need[0] === 'senior');

  /* 8. 길잡이 계산 15종 = solve/ showResult(): G.solve(sc, a, env) — 칸 모양이 scenarios.json 과 같고, 같은 화면 입력이면 head·nums 가 글자까지 같음 */
  const slotBad = Object.keys(XS.SLOT).filter(k => { const q = D.q[k], s = XS.SLOT[k]; if (!q) return true; const qt = q.type, qo = q.opts ? q.opts.map(x => x[0]) : undefined; return qt !== s.type || JSON.stringify(qo) !== JSON.stringify(s.opts) || (q.def != null ? q.def : undefined) !== s.def; });
  check('길잡이 칸 모양(종류·선택지·기본값) = scenarios.json q', !slotBad.length, slotBad);
  const askBad = Object.keys(XS.CALC).filter(c => { const sc = D.sc.find(x => x.id === XS.CALC[c].id); return !sc || JSON.stringify(sc.ask.filter(k => k !== 'danji')) !== JSON.stringify(XS.CALC[c].ask); });
  check('길잡이 계산 15종의 묻는 칸 = 화면 고민의 묻는 칸(단지 칸 제외)', !askBad.length && Object.keys(XS.CALC).length === 15, askBad);
  const rg = c => sggList.find(x => x.code === c);
  const CASES = [
    ['jeonse_safety', [{ htype: 'villa', dep: 25000, pub: 20000, senior: 0, code: '11440' }, { htype: 'house', dep: 30000, pub: 20000, senior: 8000, code: '45210' }, { htype: 'apt', dep: 40000, kb: 60000, pub: 42000, senior: 10000, code: '26350' }, { htype: 'offi', dep: 15000, kb: 20000, pub: 14000, senior: 0, code: '11680' }]],
    ['wolse_compare', [{ dep: 30000, wdep: 5000, wrent: 100 }, { dep: 30000, wdep: 5000, wrent: 100, jrate: 3.9 }, { dep: 50000, wdep: 10000, wrent: 180, jrate: 5.2 }]],
    ['rent_raise', [{ dep: 30000 }, { dep: 10000, wrent: 60 }, { dep: 50000, wrent: 0 }]],
    ['lease_renew', [{ end: '2027-03-31', dep: 40000 }, { end: '2026-12-31', dep: 20000 }]],
    ['lease_contract_check', [{ dep: 20000, szone: 'seoul' }, { dep: 8000, szone: 'etc' }, { dep: 15000, szone: 'over' }]],
    ['rent_to_buy', [{ dep: 30000, cash: 10000, income: 8000, code: '11440' }, { dep: 20000, cash: 5000, income: 5000, code: '45210', lrate: 4.6 }]],
    ['broker_fee', [{ deal: 'sale', amt: 90000 }, { deal: 'jeonse', amt: 30000 }, { deal: 'wolse', amt: 1000, wrent: 70 }, { deal: 'sale', amt: 4000 }]],
    ['move_schedule', [{ deal: 'sale', amt: 80000, mdate: '2027-02-15', size: 'h' }, { deal: 'jeonse', amt: 30000, mdate: '2027-01-10', size: 's' }]],
    ['first_home', [{ price: 50000, code: '11440' }, { price: 120000, code: '26350', over85: 'y' }, { price: 25000, code: '45210' }]],
    ['policy_loan', [{ price: 50000, code: '11440', income: 7000, own: 'none' }, { price: 50000, code: '11440', income: 7000, own: 'first', kids: '1', newly: 'y', baby: 'y', dual: 'y' }, { price: 90000, code: '41273', income: 12000, own: 'one' }]],
    ['switch_order', [{ code: '11440', new_code: '11650', newprice: 200000, income: 15000 }, { code: '45210', new_code: '26350', newprice: 60000, income: 6000, debt: 600, lrate: 4.4 }]],
    ['temp_two_house', [{ acq: '2020-03-01', newd: '2026-12-01', oa: 'y', na: 'y' }, { acq: '2025-01-10', newd: '2026-06-01', oa: 'n', na: 'u', pre: 'y' }, { acq: '2019-05-05', newd: '2027-03-01' }]],
    ['one_house_exempt', [{ acq: '2021-05-01', rs: 'acq', code: '11440' }, { acq: '2024-09-01', rs: 'none', adj: 'n', salep: 90000 }, { acq: '2023-02-01', rs: '2023-06-01', code: '11680', salep: 150000 }]],
    ['gift_when', [{ rel: 'child', value: 80000, pub: 50000, code: '11440' }, { rel: 'spouse', value: 120000, pub: 80000, code: '45210', gdebt: 30000, donorone: 'y' }]],
    ['rental_biz', [{ rtype: 'l8', regd: '2018-03-01', rkind: 'n', rstate: 'auto' }, { rtype: 's4', regd: '2017-07-01', rkind: 'y', rstate: 'keep' }, { rtype: 'l10', regd: '2021-01-15', rkind: 'n', rstate: 'self' }]]];
  bad = []; cnt = 0;
  for (const [calc, list] of CASES) for (const a of list) {
    const g = XS.GROUP[calc], r = await call(g, Object.assign({ calc }, a)); cnt++; sz(g, r);
    /* 화면 입력 모양: 금액 만 원·y/n·날짜·지역 객체, 비운 칸은 화면 기본값, 모름(u)은 null */
    const s = {}; XS.CALC[calc].ask.forEach(k => { const sp = XS.SLOT[k];
      if (k === 'region') { if (a.code) s.region = rg(a.code); return; } if (k === 'newreg') { if (a.new_code) s.newreg = rg(a.new_code); return; }
      if (a[k] == null) { if (sp.def != null) s[k] = sp.def; return; } s[k] = sp.type === 'yesno3' ? (a[k] === 'u' ? null : a[k]) : a[k]; });
    if (s.rs === 'acq') s.rs = s.acq; if (s.rs === 'none') delete s.rs;
    const d = G.solve(D.sc.find(x => x.id === XS.CALC[calc].id), Object.assign({}, s, { facts: {} }), E);
    if (!r.ok || !d || d.need || d.err || r.value.head !== d.head || JSON.stringify(r.value.nums.map(x => [x.k, x.v])) !== JSON.stringify((d.nums || []).map(x => [x.k, x.v]))) bad.push({ calc, a, tool: r.ok ? r.value.head : r.why + ':' + (r.need || r.bad || []).join(), page: d && (d.head || d.need || d.err) });
  }
  check(`길잡이 계산 ${cnt}개 입력(15종): 도구 = 고민 해결 화면 해법(결론·숫자 글자까지)`, !bad.length, bad.slice(0, 4));
  /* 필수 입력 계약: 꼭 필요한 칸 하나씩 빼면 계산하지 않고 그 칸을 되물음(화면 질문 문장 그대로) */
  bad = [];
  for (const [calc, list] of CASES) { const a = list[0], g = XS.GROUP[calc];
    for (const k of XS.CALC[calc].must) { const b = Object.assign({ calc }, a); if (k === 'region') { delete b.code; delete b.region; } else if (k === 'newreg') { delete b.new_code; } else delete b[k];
      if (k === 'pub' && calc === 'jeonse_safety') continue;
      const r = await call(g, b), key = k === 'newreg' ? 'newreg' : k;
      if (r.ok || r.why !== 'need' || r.need.indexOf(key) < 0 || !(r.ask && r.ask.t)) bad.push({ calc, drop: k, got: r.ok ? 'ok' : r.why + ':' + (r.need || []).join() }); } }
  check('길잡이 계산 15종: 꼭 필요한 칸이 빠지면 지어내지 않고 되물음(보증금 안전의 선순위 채권·지역 포함)', !bad.length, bad.slice(0, 6));
  const jn = await call('lease_calc', { calc: 'jeonse_safety', htype: 'villa', dep: 25000, senior: 0, code: '11440' });
  check('보증금 안전: 공시가격·시세 둘 다 없으면 되물음(주택가격 없이 \'위험 없음\' 단정 금지)', !jn.ok && jn.need[0] === 'pub', jn);

  /* 9. 청약 법규(cy_rules) = chungyak/cy-engine.js — 가점제·추첨제 비율 칸이 엔진 lottery() 와 같고 숫자 칸으로도 나옴(J02 P0: 85㎡ 초과를 100% 로 지어낸 것) */
  const rt = await call('cy_rules', { topic: 'ratio' });
  const zf = { tg: ['투기과열지구'], ov: ['조정대상지역'], pub: ['공공주택지구'], etc: [] };
  const cellBad = rt.ok ? rt.value.cells.filter(c => c.txt !== CY.lottery(zf[c.zone], ['전용 60㎡ 이하', '60~85㎡', '85㎡ 초과'].indexOf(c.band), '경기도').txt) : ['fail'];
  check('청약 가점제·추첨제 12칸 = 엔진 lottery() 글자 그대로', rt.ok && rt.value.cells.length === 12 && !cellBad.length, cellBad);
  const J = async (zone, area) => (await call('cy_rules', { topic: 'ratio', zone, area })).value.cells.filter(c => c.zone === zone && c.band === ['전용 60㎡ 이하', '60~85㎡', '85㎡ 초과'][CY.bandOf(area)])[0];
  const j1 = await J('tg', 120), j2 = await J('ov', 120), j3 = await J('etc', 120), j4 = await J('tg', 59), j5 = await J('etc', 84);
  check('J02 회귀: 85㎡ 초과 투기과열 가점 80·추첨 20 / 청약과열 50·50 / 그 밖 가점 0·추첨 100 · 60㎡ 이하 투기과열 40·60 · 그 밖 85㎡ 이하 가점 40% 이하(공고)', j1.gajum === 80 && j1.chucheom === 20 && j2.gajum === 50 && j2.chucheom === 50 && j3.gajum === 0 && j3.chucheom === 100 && j4.gajum === 40 && j4.chucheom === 60 && j5.gajum === 40 && j5.upTo === true, [j1, j2, j3, j4, j5]);
  const ra = await call('cy_rules', { topic: 'ratio', zone: 'ov', area: 102 });
  check('비율: 지역·면적을 주면 그 칸 하나를 answer 로(AI 가 표를 옮겨 읽다 틀리지 않게)', ra.value.answer === '청약과열지역(조정대상지역) 85㎡ 초과: 가점제 50% · 추첨제 50%' && /그대로/.test(ra.value.say), ra.value.answer);
  const sp = await call('cy_rules', { topic: 'special' });
  check('특별공급 8종 × 민영·국민 — 유형·조문(제35조~제49조)·2026-11-24 시행', sp.ok && new Set(sp.value.items.map(x => x.type)).size === 8 && sp.value.items.every(x => /규칙/.test(x.law)) && /2026-11-24 시행/.test(sp.asOf));
  const nw = await call('cy_rules', { topic: 'new', kind: 'p' });
  check('신혼부부(민영) 소득 기준 = 엔진 INCOME_PCT 글자 그대로', nw.ok && nw.value.items[0].income === CY.INCOME_PCT.new('p'));
  const pg = await call('cy_rules', { topic: 'pub_general' });
  check('엔진에 없는 규정(국민주택 순차제)은 gap 으로 밝힘', /순차제/.test(pg.value.gap));
  /* 재당첨·전매·실거주 = 청약 분양가·입지 화면 cy-plan rules() 와 같은 값 */
  const CP = require('../assets/cy-plan.js'); bad = [];
  for (const [sido, city, zone, sh, pl] of [['서울특별시', '', 'tg', 'n', 'n'], ['경기도', '수원시', 'ov', 'n', 'n'], ['경기도', '하남시', '', 'y', 'y'], ['부산광역시', '', '', 'n', 'n'], ['충청남도', '천안시', '', 'n', 'n'], ['인천광역시', '', '', 'y', 'n']]) for (const t of ['rewin', 'resale', 'live']) {
    const r = await call('cy_rules', Object.assign({ topic: t, sido, sh, pub_land: pl }, city ? { city } : {}, zone ? { zone } : {}));
    const f = [].concat(zone === 'tg' ? ['투기과열지구'] : zone === 'ov' ? ['조정대상지역'] : [], sh === 'y' ? ['분양가상한제'] : [], pl === 'y' ? ['공공주택지구'] : []);
    const R = CP.rules({ f, sd: sido, ad: sido + ' ' + city, g: city, n: '', k: '민영' });
    const ok = r.ok && (t === 'rewin' ? r.value.years === R.rewin.y && r.value.text === R.rewin.txt : t === 'resale' ? r.value.period === R.resale : r.value.has === R.live.has && r.value.text === R.live.txt);
    if (!ok) bad.push({ sido, city, zone, t, tool: r.value, page: t === 'rewin' ? R.rewin : t === 'resale' ? R.resale : R.live });
  }
  check('재당첨 제한·전매제한·실거주의무 18개: 도구 = 청약 분양가·입지 화면(cy-plan rules) 글자 그대로', !bad.length, bad.slice(0, 3));
  for (const t of ['special', 'all', 'new', 'first', 'multi', 'old', 'baby', 'inst', 'youth', 'reloc', 'rank1', 'ratio', 'deposit', 'nohome', 'deps']) for (const k of [undefined, 'p', 'g']) for (const c of [{}, { married: '2024-12', house: 0, acc_months: 86, kids: 2 }]) sz('cy_rules:' + t, await call('cy_rules', Object.assign({ topic: t }, k ? { kind: k } : {}, c)));

  /* 10. 상권 지표 = 상가·건물 화면(comm-view.js)과 같은 파일(comm/{구}.json rone)·같은 함수(roneRows·roneVal) */
  const K = require('../assets/comm-core.js'), CF = JSON.parse(fs.readFileSync(W('tools/fixtures/asst-comm/11440.json'), 'utf8'));
  const EM = Object.assign({}, E, { loadAux: async p => p === 'comm/11440' ? CF : null });
  const cmk = await AT.run({ id: 'x', tool: 'comm_market', args: { code: '11440' } }, EM); sz('comm_market', cmk);
  const vw = K.roneRows(CF.rone), flat = r => r.map(x => x.items.map(i => `${x.area}|${i.typ}|${i.met}|${K.roneVal(i)}|${i.at}`)).flat();
  check('상권 지표: 도구 값 = 상가·건물 화면 roneRows·roneVal(상권·종류·지표·값·분기 글자까지)', cmk.ok && JSON.stringify(cmk.value.rone.map(x => x.items.map(i => `${x.area}|${i.type}|${Object.keys(K.RMET).find(k => K.RMET[k] === i.metric)}|${i.value}|${i.at}`)).flat()) === JSON.stringify(flat(vw.filter(x => cmk.value.rone.some(y => y.area === x.area)))) && cmk.value.rone.map(x => x.area).join() === vw.filter(x => cmk.value.rone.some(y => y.area === x.area)).map(x => x.area).join(), cmk.value && cmk.value.rone && cmk.value.rone[0]);
  /* 12/26 운영 AI 시험: 화면 앞쪽의 조사 끝난 상권(2012·2016년)만 AI 에 가던 것 — 최근 조사 상권(1년 안) 먼저, 순서는 화면 그대로 */
  check('상권 지표: AI 에 가는 상권은 최근 조사 상권(마포: 영등포신촌>공덕역·망원역 포함, 2012년 조사 종료 상권 빠짐)', cmk.value.rone.some(x => /망원역/.test(x.area)) && !cmk.value.rone.some(x => x.items.some(i => /2012/.test(i.at))), cmk.value.rone.map(x => x.area));
  const cmn = await AT.run({ id: 'x', tool: 'comm_market', args: { code: '45210' } }, EM), cmq = await AT.run({ id: 'x', tool: 'comm_market', args: {} }, EM);
  check('상권 지표: 자료 없는 지역은 nodata(지어내지 않음) · 지역 없으면 되물음', !cmn.ok && cmn.why === 'nodata' && !cmq.ok && cmq.need[0] === 'region');
  const ps = fs.readFileSync(W('assets/assistant-tools.js'), 'utf8');
  check('public_stats shop 이 공실률을 \'준비 중\'으로 말하지 않고 comm_market 으로 넘김(두 도구가 어긋나던 것)', !/임대료·공실률', '자료 준비 중/.test(ps) && /comm_market 도구로/.test(ps));

  /* 11. 팔 때 정산 = 갈아타기 계산기 render(): SW.sell({ sale, acq, exp(비우면 추정), acqDate, saleDate, residMonths, houses, acqAdj, saleAdj(2채 이상만), oldLoan }) */
  const SW = require('../switch/switch-core.js');
  bad = []; cnt = 0;
  for (const [sale, acq, acqDate] of [[90000, 50000, '2015-03-10'], [150000, 70000, '2019-06-01'], [60000, 55000, '2024-01-15'], [250000, 80000, '2010-05-05']]) for (const hh of [1, 2, 3]) for (const [rsm, exp, loan, aadj, sadj] of [[60, null, 0, 'n', 'n'], [0, 3000, 20000, 'y', 'y'], [24, null, 10000, 'y', 'n']]) {
    const r = await call('sell_settle', Object.assign({ sale, acq, acq_date: acqDate, hh, rs_months: rsm, acq_adj: aadj, sale_adj: sadj, old_loan: loan, sale_date: '2026-12-24' }, exp != null ? { exp } : {})); cnt++; sz('sell_settle', r);
    const d = SW.sell({ sale, acq, exp, acqDate, saleDate: '2026-12-24', residMonths: rsm, houses: hh, acqAdj: aadj === 'y', saleAdj: hh >= 2 && sadj === 'y', oldLoan: loan });
    if (!r.ok || r.value.net !== Math.round(d.net) || r.value.cgt_won !== d.r.total || r.value.exp !== Math.round(d.exp)) bad.push({ sale, acq, hh, rsm, exp, tool: r.value && [r.value.net, r.value.cgt_won], page: [Math.round(d.net), d.r.total], why: r.why });
  }
  check(`팔 때 정산 ${cnt}개 입력: 도구 = 갈아타기 계산기(switch-core sell) 손에 남는 돈·양도세 원 단위`, !bad.length, bad.slice(0, 4));
  /* 필요경비 기본값 통일(대표 12/24 10:50): 모르면 공용 추정값(tax/exp-estimate.js) — 세금 화면(tax-ui: 칸을 비우면 추정)·갈아타기 화면(switch-core sell exp null)·transfer_tax·sell_settle 이 원 단위까지 같음 */
  const XE = require('../tax/exp-estimate.js'); bad = []; cnt = 0;
  for (const [acq, acqp, salep] of [['2015-03-10', 50000, 90000], ['2019-06-01', 70000, 130000], ['2012-01-15', 30000, 60000], ['2010-05-05', 80000, 250000], ['2021-08-01', 60000, 72000], ['2017-09-01', 45000, 98000]]) for (const hh of [1, 2, 3]) for (const rsm of [0, 36]) {
    const exW = Math.round(XE.estimate(acqp, acq).total) * 1e4;
    const page = T.calcCGT({ acqDate: acq, acqPrice: acqp * 1e4, price: salep * 1e4, expenses: exW, residMonths: rsm, living: rsm > 0, houses: hh, acqAdj: false, adjAt: () => false, saleDate: '2026-12-24', salePrice: salep * 1e4, saleAdj: false }).total;
    const sw = SW.sell({ sale: salep, acq: acqp, exp: null, acqDate: acq, saleDate: '2026-12-24', residMonths: rsm, houses: hh, acqAdj: false, saleAdj: false, oldLoan: 0 }).r.total;
    const t1 = await call('transfer_tax', { acq, acqp, salep, hh, rs_months: rsm, sale_date: '2026-12-24', acq_adj: 'n', exp_unknown: 'y' });
    const t2 = await call('sell_settle', { sale: salep, acq: acqp, acq_date: acq, hh, rs_months: rsm, acq_adj: 'n', sale_adj: 'n', sale_date: '2026-12-24', exp_unknown: 'y' }); cnt++;
    if (!(t1.ok && t2.ok && t1.value.total_won === page && sw === page && t2.value.cgt_won === page && t1.value.exp_estimated && /추정값/.test(t1.ask.why))) bad.push({ acq, acqp, salep, hh, rsm, page, sw, tool: t1.value && t1.value.total_won, sell: t2.value && t2.value.cgt_won });
  }
  check(`필요경비 모름 ${cnt}개 입력: 세금 화면 = 갈아타기 화면 = transfer_tax = sell_settle(공용 추정값, 원 단위) · 결과에 '추정값' 안내`, !bad.length, bad.slice(0, 3));
  const tui = fs.readFileSync(W('tax/tax-ui.js'), 'utf8'), sws = fs.readFileSync(W('switch/switch-core.js'), 'utf8');
  check('세금 화면·갈아타기 화면 소스가 공용 추정 함수(JDJ_EXPEST/exp-estimate.js)를 씀 · 화면에 exp-estimate.js 실림', /JDJ_EXPEST\.estimate\(num\(\$\('acqPrice'\)\), acqDate\)/.test(tui) && /exp-estimate\.js/.test(sws) && /exp-estimate\.js/.test(fs.readFileSync(W('tax/index.html'), 'utf8')) && /exp-estimate\.js/.test(fs.readFileSync(W('switch/index.html'), 'utf8')));
  const tg = await call('transfer_tax', { acq: '2015-03-10', acqp: 50000, salep: 90000, hh: 2, rs_months: 0, sale_date: '2026-12-24', acq_adj: 'n', exp: 1200 });
  const pg2 = T.calcCGT({ acqDate: '2015-03-10', acqPrice: 50000 * 1e4, price: 90000 * 1e4, expenses: 1200 * 1e4, residMonths: 0, living: false, houses: 2, acqAdj: false, adjAt: () => false, saleDate: '2026-12-24', salePrice: 90000 * 1e4, saleAdj: false }).total;
  check('필요경비를 말하면(1,200만 원) 그 값 그대로 · 추정 표시 없음', tg.ok && tg.value.total_won === pg2 && !tg.value.exp_estimated && !tg.ask);
  const af = await AT.run({ id: 'x', tool: 'transfer_tax', args: { acq: '2015-03-10', acqp: 50000, salep: 90000, hh: 2, rs_months: 0, acq_adj: 'n' } }, Object.assign({}, E, { expAskFirst: 1 }));
  check('새 상담 흐름(E.expAskFirst): 필요경비를 먼저 물음(need exp + 추정값 미리 알림)', !af.ok && af.need[0] === 'exp' && /추정값/.test(af.ask.why) && af.value.est > 0);
  const sn = await call('sell_settle', { sale: 90000, acq: 50000, acq_date: '2015-03-10', hh: 1 });
  check('팔 때 정산: 1주택인데 실제 산 기간이 없으면 되물음 · 지역(조정 여부) 없으면 되물음', !sn.ok && sn.need[0] === 'rs_months' && (await call('sell_settle', { sale: 90000, acq: 50000, acq_date: '2015-03-10', hh: 2 })).need[0] === 'region');

  /* 12. 2차 도구 — 화면 함수와 같은 값 */
  { const XFER = require('../tax/transfer-engine.js'), TMP = require('../assets/temp-core.js'), PS = require('../assets/presale-core.js'), KKc = require('../assets/kk-core.js'), ORc = require('../assets/oneroom-core.js');
    /* 매도 순서 = tax-ui runOrder: compareOrders(houses, { today, start: 한 달 뒤, interval 12, growth 0 }) */
    const hs = '2015-03-10/50000/90000/60/n; 2020-08-01/40000/52000/0/n; 2018-04-01/60000/80000/24/n';
    const so = await call('sell_order', { houses: hs, start: '2027-02-01', interval: 12 });
    const H = hs.split(';').map((x, i) => { const p = x.trim().split('/'); return { name: ['집 A', '집 B', '집 C'][i], acqDate: p[0], acqPrice: +p[1] * 1e4, price: +p[2] * 1e4, expenses: 0, residMonths: +p[3], living: +p[3] > 0, acqAdj: false, adjAt: () => false }; });
    const CO = T.compareOrders(H, { today: '2026-12-24', start: '2027-02-01', interval: 12, growth: 0 });
    check('다주택 매도 순서 = 세금 화면 compareOrders(최소·최대 순서·합계 원 단위)', so.ok && so.value.best.total_won === CO.best.total && so.value.worst.total_won === CO.worst.total && so.value.best.order === CO.best.sales.map(x => x.name).join(' → '), [so.value && so.value.best, CO.best.total]);
    const soN = await call('sell_order', { houses: '2015-03-10/50000/90000/60/n' });
    check('매도 순서: 두 채 미만이면 되물음', !soN.ok && soN.need[0] === 'houses');
    /* 가족 이전 비교 = transfer-ui run: compareTransfer(p) — 기본값(자녀 1명·싼 값 80%) */
    const ft = await call('family_transfer', { market: 90000, pub: 60000, acq_date: '2012-05-01', acqp: 40000, owner_houses: 1, rs_months: 120, acq_adj: 'n' });
    const p = { today: '2026-12-24', market: 9e8, std: 6e8, over85: false, adjNow: false, owner: { acqDate: '2012-05-01', acqPrice: 4e8, expenses: 0, residMonths: 120, houses: 1, acqAdj: false, saleAdj: false }, child: { minor: false, houses: 0, prior: 0 }, low: { price: 72000 * 1e4 }, gift: { debt: 0 },
      inh: { other: 0, fin: 0, debt: 0, funeral: 0, spouse: false, spouseGets: null, children: 1, parents: 0, minorAges: [], elderly: 0, disabledYears: 0, cohab: false } };
    const XR = XFER.compareTransfer(p);
    check('가족에게 넘기기 비교 = 양도·증여·상속 비교 화면 compareTransfer(경로별 가족 전체 세금)', ft.ok && JSON.stringify(ft.value.paths.map(x => x.family_won)) === JSON.stringify(XR.paths.map(x => x.family)), [ft.value && ft.value.paths.map(x => x.family_won), XR.paths.map(x => x.family)]);
    /* 시장 온도 = temp 화면 region·summary·comps (temp-test 와 같은 꼴의 자료) */
    const TI = { asof: '2026-11-27', week: '2026-11-23', lm: '202610', kr: { nm: '전국', l: 2, lm: '202610', c: { v: { n3: 108388, base: 118775, from: '202608', to: '202610' } }, why: '거래는 평소 수준이에요.' }, sido: { s00: { nm: '서울특별시', short: '서울', l: 3, c: { v: { n3: 11513, base: 15936, from: '202608', to: '202610' } }, why: 'w' } },
      g: { '11710': { nm: '송파구', sid: 's00', l: 3, lm: '202610', why: '신고가가 평소보다 자주 나와요.', k: { v: 0, u: 2, nh: 2 }, c: { v: { n3: 745, base: 1100, from: '202608', to: '202610' }, u: { r: 53.6, dn: 40.9, n: 474 }, nh: { r: 31.2, n: 520 } } } } };
    const ET = Object.assign({}, E, { loadAux: async x => x === 'temp/index' ? TI : null });
    const mt = await AT.run({ id: 'x', tool: 'market_temp', args: { code: '11710' } }, ET), mk = await AT.run({ id: 'x', tool: 'market_temp', args: { region: '서울' } }, ET), mk2 = await AT.run({ id: 'x', tool: 'market_temp', args: {} }, ET);
    const sm = TMP.summary(TI, TMP.region(TI, '11710'));
    check('시장 온도 = temp 화면 summary·comps(송파구 따뜻함 · 서울 · 전국 기본)', mt.ok && mt.value.label === sm.t && mt.value.indicators.length === TMP.comps(TMP.region(TI, '11710')).length && mk.ok && mk.value.region === '서울특별시' && mk2.ok && mk2.value.region === '전국', [mt.value, mk.value && mk.value.region]);
    /* 분양권 웃돈 = presale-core summary(rowsOf) — 거래 목록 화면(trade-list)과 같은 파일 */
    const PI = JSON.parse(fs.readFileSync(W('tools/fixtures/presale/silv-44200-index.json'), 'utf8')), PY = JSON.parse(fs.readFileSync(W('tools/fixtures/presale/silv-44200-2026.json'), 'utf8'));
    const EP = Object.assign({}, E, { loadAux: async x => x === 'silv/44200/index' ? PI : x === 'silv/44200/2026' ? PY : null });
    const pd = await AT.run({ id: 'x', tool: 'presale_deal', args: { code: '44200', name: '더샵 탕정인피니티시티 2차' } }, EP);
    const cx = PS.findComplex(PI, '더샵 탕정인피니티시티 2차'), sm2 = PS.summary(PS.rowsOf(PY.rows, { id: cx.id }));
    check('분양권 거래·웃돈 = presale-core summary(건수·중간값·웃돈 중간값)', pd.ok && pd.value.n === sm2.n && pd.value.med === sm2.med && pd.value.premium.med === sm2.pmMed, [pd.value && [pd.value.n, pd.value.med], [sm2.n, sm2.med]]);
    /* 깡통전세 확률 = 전세 안전 점검 KK.estimate({ kk, code, dep, senior, price: 단지 시세 }) */
    const KD = JSON.parse(fs.readFileSync(W('data/kkang.json'), 'utf8')), code = Object.keys(KD.reg)[0], rt0 = AT.TOOLS.recent_trades.run;
    AT.TOOLS.recent_trades.run = async () => ({ ok: true, value: { price: 50000, at: '202611', band: '84㎡대' } });
    const kp = await AT.run({ id: 'x', tool: 'kkang_prob', args: { danji: { code, dong: '가동', apt: '시험' }, dep: 40000, senior: 0 } }, Object.assign({}, E, { loadAux: async x => x === 'rent/kk' ? KD : null }));
    AT.TOOLS.recent_trades.run = rt0;
    const ke = KKc.estimate({ kk: KD, code, dep: 40000, senior: 0, price: 50000 });
    check('깡통전세 확률 = 전세 안전 점검 KK.estimate(같은 시세·보증금)', (kp.ok && ke.p === kp.value.prob_raw && kp.value.ratio_pct === Math.round(ke.ratio * 100)) || (!kp.ok && ke.miss), [kp.value, ke.p]);
    const kn = await AT.run({ id: 'x', tool: 'kkang_prob', args: { danji: { code, dong: '가동', apt: '시험' }, dep: 40000 } }, E);
    check('깡통전세: 선순위 채권을 모르면 되물음', !kn.ok && kn.need[0] === 'senior');
    /* 원룸·투룸 = oneroom 화면 render(rentDeals → rentStats) */
    const U = (dong, name, deals) => [dong, name, '40㎡ 이하', '1-1', 20, 0, 0, null, null, null, deals, {}];
    const RV = { to: '202611', m0: '202311', units: [U('가동', 'A빌라', [[20261101, 20, 3, 1000, 50, 0], [20261001, 20, 3, 1000, 60, 1], [20260901, 25, 2, 15000, 0, 0], [20260801, 45, 2, 3000, 70, 0]])] }, RO = { to: '202611', m0: '202311', units: [U('나동', 'B오피스텔', [[20260701, 30, 9, 500, 70, 2], [20260601, 18, 5, 17000, 0, 0]])] };
    const EO = Object.assign({}, E, { loadAux: async x => x === 'rent/v/11440' ? RV : x === 'rent/o/11440' ? RO : null });
    const orr = await AT.run({ id: 'x', tool: 'oneroom_rent', args: { code: '11440' } }, EO);
    const deals = ORc.rentDeals({ v: RV, o: RO, d: null }, { band: '1', dong: '', to: '202611' }), win = ORc.priceWindow([RV, RO, null], ''), st = win ? ORc.rentStats(deals, win) : ORc.rentStats(deals, ORc.closedTo('202611'), 12);
    check('원룸 시세 = 원룸·투룸 화면 rentStats(월세·전세 건수·중간값)', orr.ok && orr.value.wolse.n === st.wolse.n && orr.value.jeonse.n === st.jeonse.n && (st.wolse.n ? orr.value.wolse.rent.med === st.wolse.rent.med : true), [orr.value && orr.value.wolse, st.wolse]);
    /* 특공 신청현황 = engine special.json 값 그대로 · 없으면 nodata */
    const SJ = { updated: '2026-12-24', meta: { '2026000001': { n: '시험자이', pb: '20261201', ad: '서울특별시 강남구' } }, rows: { '2026000001': { '084.9500A': { multi: { sup: 10, req: 42 }, new: { sup: 20, req: 150 } } } } };
    const cs = await AT.run({ id: 'x', tool: 'cy_special', args: { name: '시험자이' } }, Object.assign({}, E, { loadAux: async x => x === 'chungyak/special' ? SJ : null })), cs0 = await AT.run({ id: 'x', tool: 'cy_special', args: { name: '시험자이' } }, E);
    check('특별공급 신청현황: 유형별 공급·신청·경쟁률(신청÷공급) · 자료 없으면 nodata', cs.ok && cs.value.items[0].total.find(x => x.type === '신혼부부').rate === 7.5 && !cs0.ok && cs0.why === 'nodata', cs.value);
    [so, ft, mt, pd, orr, cs].forEach((r, i) => sz('2차' + i, r)); }

  /* 13. 빌라·오피스텔 개별 건물 = 내 집 시세 빌라 탭 pick(villa-core)·오피스텔 탭(offi-core) 같은 함수 */
  { const V = require('../assets/villa-core.js'), O = require('../assets/offi-core.js'), BF = f => JSON.parse(fs.readFileSync(W('tools/fixtures/bld/' + f + '.json'), 'utf8'));
    const VD = BF('villa-11440'), VH = BF('villa-h-11440'), OD = BF('offi-11440');
    const EB = Object.assign({}, E, { loadAux: async x => x === 'villa/11440' ? VD : x === 'villa/h/11440' ? VH : x === 'offi/11440' ? OD : null });
    const bv = await AT.run({ id: 'x', tool: 'building_price', args: { kind: 'villa', code: '11440', q: '효창목타워빌' } }, EB);
    const b = V.search(VD.b, '효창목타워빌', 12)[0], tr = V.markHighs(V.tradesOf(b, VH)), hi = V.highs(tr, VH.to);
    check('빌라 건물 = 빌라 탭 같은 함수(건물·최근 1년 건수·최고가·대표 면적)', bv.ok && bv.value.name === V.nameOf(b) && bv.value.trades12 === V.n12(tr, VH.to) && bv.value.rep_area === V.repArea(b, tr, VH.to) && (hi && hi.hi ? bv.value.high.amt === hi.hi.amt : !bv.value.high), bv.value);
    const bj = await AT.run({ id: 'x', tool: 'building_price', args: { kind: 'villa', code: '11440', q: '공덕동 111-4' } }, EB);
    check('빌라: 동·지번으로도 같은 건물', bj.ok && bj.value.name === bv.value.name);
    const bo = await AT.run({ id: 'x', tool: 'building_price', args: { kind: 'offi', code: '11440', q: '상암 한화 오벨리스크' } }, EB);
    const u = O.search(OD.units, '상암 한화 오벨리스크', 12)[0], ps = O.priceSeries(u, OD), lt = O.latest(ps.s, ps.months);
    check('오피스텔 건물 = 오피스텔 탭 같은 함수(3개월 시세·최근 거래)', bo.ok && bo.value.name === O.nameOf(u) && (lt ? bo.value.price3m.v === lt.v : bo.value.price3m === null) && bo.value.recent.length > 0, bo.value && bo.value.price3m);
    const bn = await AT.run({ id: 'x', tool: 'building_price', args: { kind: 'villa', code: '11440' } }, EB);
    check('건물: 이름·지번이 없으면 되물음', !bn.ok && bn.need[0] === 'q');
    [bv, bo].forEach(r => sz('building_price', r)); }

  /* 14. 학군·생활 = 단지 화면 life-view unit·rows(같은 공개 파일 life/{시·도}) */
  { const LVc = require('../assets/life-view.js'), LF = JSON.parse(fs.readFileSync(W('tools/fixtures/life-data.json'), 'utf8')).life.s11;
    const ES = Object.assign({}, E, { loadAux: async x => x === 'life/s11' ? LF : null });
    const k0 = Object.keys(LF.u)[0].split('|'), k1 = Object.keys(LF.u)[1].split('|');
    const sc = await AT.run({ id: 'x', tool: 'school_info', args: { danji: { code: k0[0], dong: k0[1], jibun: k0[2], apt: 'A', sd: 's11' }, b: { code: k1[0], dong: k1[1], jibun: k1[2], apt: 'B', sd: 's11' } } }, ES);
    const want = LVc.rows(LVc.unit(LF, Object.keys(LF.u)[0]), LF).map(r => r.v);
    check('학군·생활 = 단지 화면 life-view rows(글자 그대로) · 두 단지 비교', sc.ok && sc.value.compare && JSON.stringify(sc.value.items[0].rows.map(r => r.value)) === JSON.stringify(want), sc.value);
    const sn = await AT.run({ id: 'x', tool: 'school_info', args: {} }, ES);
    check('학군: 단지가 없으면 되물음', !sn.ok && sn.need[0] === 'danji'); sz('school_info', sc); }

  /* 15. 매물 가격 확인 = 화면 evalApt 가 부르는 check-core aptEval(같은 함수) — 같은 구 단지 파일(실제 공개 자료 일부) */
  { const CKc = require('../assets/check-core.js'), Mc = require('../assets/mine-core.js'), PSc = require('../assets/price-sheet.js'), PF = JSON.parse(fs.readFileSync(W('tools/fixtures/dong-search/price-11350.json'), 'utf8'));
    const EC = Object.assign({}, E, { M: Mc, months: PF.months, loadUnits: async () => PF.units });
    const hs = fs.readFileSync(W('check/index.html'), 'utf8');
    check('매물 가격 확인 화면이 check-core aptEval 을 부름(비교 흐름 한 곳)', /CK\.aptEval\(\{ M, bands: bs, units: S\.units/.test(hs) && !/const ownAll = pick\(row\)/.test(hs));
    check('매물 가격 확인 화면이 같은 날짜 기준(toD·withRecent)을 넘김', /toD: P\.sggLast \? P\.sggLast\(d\.code, S\.units\) : '', withRecent: P\.withRecent/.test(hs));
    bad = []; cnt = 0;
    for (const [apt, price, area, floor] of [['청암2단지', 48000, 49.8, 10], ['청암2단지', 55000, 0, 0], ['은빛1단지', 45000, 49.8, 3], ['벽산', 40000, 0, 12], ['두산', 52000, 0, 0]]) {
      const bands = PF.units.filter(u => u[2] === apt).sort((x, y) => x[4] - y[4]); if (!bands.length) continue; const dj = { code: bands[0][0], dong: bands[0][1], apt, jibun: String(bands[0][8] || '') };
      const r = await AT.run({ id: 'x', tool: 'price_check', args: Object.assign({ danji: dj, price }, area ? { area } : {}, floor ? { floor } : {}) }, EC); cnt++; sz('price_check', r);
      const to = String(PF.months[PF.months.length - 1]), X = CKc.aptEval({ M: Mc, bands: bands.filter(u => String(u[8] || '') === dj.jibun), units: PF.units, band: (B0 => B0[3])(bands.find(u => u[3] === Mc.defaultBand(bands)) || bands[0]), area: area || 0, shownArea: area ? 0 : +(bands.find(u => u[3] === Mc.defaultBand(bands)) || bands[0])[4], months: PF.months, to, toD: PSc.sggLast(dj.code, PF.units), withRecent: PSc.withRecent, price, kind: 'sale', floor: floor || null, word: '' });   // 화면 evalApt(기본 평형 = M.defaultBand — check/index.html fallback, 12/26 #746 뒤) 와 같은 날짜 기준(시·군·구 마지막 계약일 · 이번 달 신고분 — 12/26)
      if (!r.ok || !X || !X.r || r.value.base !== X.r.base || r.value.n !== X.r.n || r.value.verdict !== CKc.diffWord(X.r.diff, CKc.spanName(X.r.months) + ' 거래').text) bad.push({ apt, price, tool: r.ok ? [r.value.base, r.value.n] : r.why, page: X && X.r ? [X.r.base, X.r.n] : null });
    }
    check(`매물 가격 확인 ${cnt}개: 도구 = 화면 aptEval(비교 기준가·건수·큰 문장 글자)`, cnt >= 3 && !bad.length, bad.slice(0, 3));
    const pn = await AT.run({ id: 'x', tool: 'price_check', args: { danji: { code: '11350', dong: '상계동', apt: '청암2단지' } } }, EC);
    check('매물 가격 확인: 가격이 없으면 되물음', !pn.ok && pn.need[0] === 'price'); }

  /* 16. 주간 동향 = 주간 동향 화면·첫 화면 주간 브리핑과 같은 weekly/latest.json(숫자·문장 그대로) */
  { const WL = JSON.parse(fs.readFileSync(W('tools/fixtures/weekly-latest.json'), 'utf8')), EW = Object.assign({}, E, { loadAux: async x => x === 'weekly/latest' ? WL : null });
    const w0 = await AT.run({ id: 'x', tool: 'weekly_trend', args: {} }, EW), w1 = await AT.run({ id: 'x', tool: 'weekly_trend', args: { region: '서울' } }, EW), w2 = await AT.run({ id: 'x', tool: 'weekly_trend', args: { code: '11440' } }, EW);
    check('주간 동향: 전국·서울·마포구 값 = 공개 파일 rows 그대로(변동률·건수·문장)', w0.ok && w0.value.line === ((WL.rows['00'] || {}).line || WL.kr_line) && w1.ok && w1.value.chg === WL.rows['11'].chg && w1.value.line === WL.rows['11'].line && w2.ok && w2.value.n === WL.rows['11440'].n, [w1.value, w2.value && w2.value.n]);
    sz('weekly_trend', w1); }

  /* 17. AI 에 넘기는 결과 6,000자 안(llm-gateway slimOf 가 6,000자에서 잘라 JSON 이 깨지면 '가점제'처럼 끊긴 문장이 감) */
  check('새 도구 결과 모두 6,000자 안(잘림 없음)', !big.length, big.slice(0, 6));

  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
