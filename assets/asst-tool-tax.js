/* 내 비서 도구 층 — 세금 계산기(재산세·증여세·주택 수 판정) · engine #333 v2 도구 층(도구 층 담당, 대표 12/24 08:49)
   원칙: 입력형 세금 계산 화면과 '같은 핵심 함수·같은 입력 모양'을 그대로 불러요(새 계산식 없음 — 숫자는 엔진 그대로, 만 원 단위로만 바꿈).
     재산세(주택)      → tax/tax-ui.js 재산세 화면과 같은 T.propertyTax({ price, one, prevPrice, prevTax })
     재산세(상가·토지) → tax/kind-tax.js 화면과 같은 T.propTaxNonHouse({ bldg, land, landKind }) · T.compTaxLand
     증여세·증여 취득세 → tax/tax-ui.js 증여 화면과 같은 T.giftTax · T.giftAcqTax · T.giftDebtGain
     주택 수 판정       → tax/count/ 화면과 같은 HC.judge(items, { buying }) (norm 도 화면과 같은 기본값)
   필수 입력이 없으면 가정하지 않고 { ok:false, why:'need', need:[칸], ask:{ t, why(결과가 얼마나 달라지는지) } } — AI 가 되묻게.
   돌려주는 모양: { ok:true, value, basis, asOf, assume, src } · 금액은 만 원(원 단위 *_won 도 함께).
   브라우저 window.JDJ_XTAX(DEFS 를 assets/assistant-tools.js 가 등록) · node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const TX = E => (E && E.T) || root.JDJ_TAX || req('../tax/tax-engine.js');
  const HC_ = E => (E && E.HC) || root.JDJ_HCOUNT || req('../tax/house-count.js');
  const man = w => Math.round((+w || 0) / 1e4);
  const won = m => { m = Math.round(+m || 0); const s = m < 0 ? '-' : '', v = Math.abs(m), e = Math.floor(v / 1e4), r = v % 1e4; return !v ? '0원' : s + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const wonW = w => { w = Math.round(+w || 0); return Math.abs(w) >= 1e4 ? won(w / 1e4) : `${w.toLocaleString('ko-KR')}원`; };
  const pct = x => `${Math.round((+x || 0) * 100000) / 1000}%`;
  const need = (k, t, why) => ({ ok: false, why: 'need', need: [k], ask: { key: k, t, why: '이걸 여쭤보는 이유: ' + why } });
  const LAWURL = { prop: 'https://www.law.go.kr/법령/지방세법', gift: 'https://www.law.go.kr/법령/상속세및증여세법', count: 'https://www.law.go.kr/법령/소득세법시행령' };
  const asOf = T => `세법 기준일 ${T.AS_OF}`;

  /* ---------- 재산세 ---------- */
  function propertyTax(a, E) {
    const T = TX(E); if (!T || !T.propertyTax) return { ok: false, why: 'nodata' };
    const nonHouse = a.kind === 'building' || a.kind === 'comm' || a.kind === 'land' || a.kind === 'farmland', isLand = a.kind === 'land' || a.kind === 'farmland';   // tax/kind-tax.js land = land·farmland
    if (nonHouse) {   // tax/kind-tax.js 화면 그대로: 토지·농지면 건물값 0, 땅 종류 기본 sep(상가·빌딩 부속토지)
      if (isLand ? !(a.land > 0) : !(a.bldg > 0) && !(a.land > 0)) return need(isLand ? 'land' : 'bldg', isLand ? '땅 공시지가 합계(개별공시지가 × 면적)는 얼마인가요?' : '건물 시가표준액과 땅 공시지가 합계는 얼마인가요?', '상가·건물·토지 재산세는 시세가 아니라 건물 시가표준액·땅 공시지가로 매겨서, 이 값이 없으면 금액을 낼 수 없어요');
      const lk = a.land_kind === 'gen' ? 'gen' : 'sep', bv = isLand ? 0 : (a.bldg || 0);
      const pt = T.propTaxNonHouse({ bldg: bv * 1e4, land: (a.land || 0) * 1e4, landKind: lk }), ct = a.land > 0 && T.compTaxLand ? T.compTaxLand({ land: a.land * 1e4, landKind: lk }) : null;
      return { ok: true, value: { kind: a.kind, total: man(pt.total), total_won: pt.total, bldg_tax: man(pt.bTax), land_tax: man(pt.lTax), urban: man(pt.urban), edu: man(pt.edu), land_comp_tax_max: ct ? man(ct.calc) : null, land_kind: lk,
        rows: [['건물분 재산세', wonW(pt.bTax)], ['땅분 재산세', wonW(pt.lTax)], ['도시지역분', wonW(pt.urban)], ['지방교육세', wonW(pt.edu)], ['합계(1년)', wonW(pt.total)]].concat(ct ? [['땅 종부세(재산세 중복분 빼기 전 최대)', ct.calc ? wonW(ct.calc) : `없음(${lk === 'gen' ? '5억' : '80억'} 원 이하)`]] : []) },
        basis: [`건물 시가표준액 ${won(bv)} · 땅 공시지가 합계 ${won(a.land || 0)} × 공정시장가액비율 70%`, lk === 'gen' ? '땅: 종합합산(나대지·잡종지) 0.2~0.5%' : '땅: 별도합산(상가·빌딩 부속토지) 0.2~0.4%', '건물 0.25% · 도시지역분 0.14% · 지방교육세 20%'],
        asOf: asOf(T), assume: pt.notes.slice(0, 2).concat(isLand && a.bldg ? ['토지라서 건물 시가표준액은 넣지 않았어요(화면과 같음)'] : [], ['상가 건물 자체에는 종부세가 없어요']),
        src: [{ t: '지방세법 제110~112조·제151조, 종합부동산세법 제13~14조', url: LAWURL.prop }], screen: 'tax/#kind' };
    }
    if (!(a.pub > 0)) return need('pub', '그 집 공시가격은 얼마인가요?', '재산세는 시세가 아니라 공시가격(보통 시세의 60~70%)으로 매겨서, 같은 집도 공시가격에 따라 세금이 크게 달라져요');
    if (a.one !== 'y' && a.one !== 'n') return need('one', '우리 세대 집이 이 집 하나뿐인가요?', '1세대 1주택이면 공정시장가액비율이 43~45%(아니면 60%)이고 9억 원 이하면 특례세율까지 받아 재산세가 크게 줄어요');
    const one = a.one === 'y', r = T.propertyTax({ price: a.pub * 1e4, one, prevPrice: (a.prev_pub || 0) * 1e4, prevTax: (a.prev_tax || 0) * 1e4 });
    const why = [(one ? `1세대1주택이라 공정시장가액비율 ${pct(r.ratio)}` : '1세대1주택이 아니라 공정시장가액비율 60%') + ` → 과세표준 ${wonW(r.base)}`, r.special ? '공시가격 9억 원 이하 1주택 특례세율(0.05~0.35%)' : '표준세율(0.1~0.4%)'].concat(r.notes || []);
    const assume = [a.prev_pub > 0 ? '' : '작년 공시가격을 넣지 않아 과세표준상한제(작년 대비 약 5% 한도)는 따지지 않았어요 — 공시가격이 많이 올랐다면 실제 세금은 더 적을 수 있어요', '도시지역분(0.14%)·지방교육세 포함, 소방분 지역자원시설세는 빠졌어요'].filter(Boolean);
    return { ok: true, value: { total: man(r.total), total_won: r.total, tax: man(r.tax), tax_won: r.tax, urban_won: r.urban, edu_won: r.edu, ratio: r.ratio, base_won: r.base, special: !!r.special, july_won: r.july, sept_won: r.sept, lump: !!r.lump,
      rows: [['재산세', wonW(r.tax)], ['도시지역분', wonW(r.urban)], ['지방교육세', wonW(r.edu)], ['합계', wonW(r.total)], [r.lump ? '7월 한 번에' : '7월 · 9월', r.lump ? wonW(r.total) : `${wonW(r.july)} · ${wonW(r.sept)}`]],
      steps: T.propSteps ? T.stepRows(T.propSteps(r, a.pub * 1e4)) : null,   // 계산 과정 한 줄씩 { label, value, note(계산식 · 조문) } — 세금 화면과 같은 줄
      calcView: T.propSteps ? { title: '재산세 계산(2026년분)', inputs: [{ label: '공시가격', value: won(a.pub) }, { label: '1세대 1주택', value: one ? '예' : '아니요' }], result: { label: '재산세 합계(도시지역분·지방교육세 포함)', value: wonW(r.total) }, rows: T.stepRows(T.propSteps(r, a.pub * 1e4)) } : undefined },
      basis: why, asOf: asOf(T) + ' · 2026년 과세분(과세기준일 6월 1일)', assume, src: [{ t: '지방세법 제110~112조·제111조의2·제122조·제151조', url: LAWURL.prop }], screen: 'tax/#prop' };
  }

  /* ---------- 증여세 + 받는 사람 취득세 ---------- */
  const CLOSE = { spouse: 1, child: 1, minor: 1, parent: 1 };   // tax/tax-ui.js CLOSE 와 같음(배우자·직계존비속)
  function giftTax(a, E) {
    const T = TX(E); if (!T || !T.giftTax) return { ok: false, why: 'nodata' };
    if (!(a.value > 0)) return need('value', '증여할 집(재산)의 시가는 얼마인가요?', '증여세는 시가(비슷한 거래가)로 매겨서 금액이 없으면 계산할 수 없어요');
    if (!a.rel) return need('rel', '누구에게 증여하나요? (배우자·성년 자녀·미성년 자녀·부모·그 밖의 친족)', '받는 사람에 따라 공제가 6억(배우자)·5천만(성년 자녀)·2천만(미성년) 원으로 달라 세금이 수천만 원씩 바뀌어요');
    const debt = Math.min(a.debt || 0, a.value);
    const g = T.giftTax({ value: a.value * 1e4, debt: debt * 1e4, rel: a.rel, prior: (a.prior || 0) * 1e4, priorTax: (a.prior_tax || 0) * 1e4, marriage: a.marriage === 'y', skip: a.skip === 'y', filed: a.filed !== 'n' });
    const adj = a.adj === 'y' ? true : a.adj === 'n' ? false : (a.code && E && E.ADJ && E.ADJ.isAdjusted ? E.ADJ.isAdjusted(/^11/.test(a.code) ? '서울' : /^41/.test(a.code) ? '경기' : /^28/.test(a.code) ? '인천' : '그 밖의 지역', a.gu || '', E.today, { code: a.code }) === true : null);
    let acq = null; const missing = [];
    if (a.house !== 'n') {
      if (!(a.pub > 0)) missing.push({ k: 'pub', why: '받는 사람 취득세는 조정대상지역 안 공시가격 3억 원 이상이면 12%(아니면 3.5%)라, 공시가격을 알아야 취득세를 낼 수 있어요' });
      if (adj == null) missing.push({ k: 'region', why: '조정대상지역 안 주택이면 증여 취득세가 12%로 중과될 수 있어서 지역(시·군·구)이 필요해요' });
      if (!missing.length) {
        const t = T.giftAcqTax({ value: a.value * 1e4, stdPrice: a.pub * 1e4, debt: debt * 1e4, adj, donorOne: a.donor_one === 'y', close: !!CLOSE[a.rel], over85: a.over85 === 'y', recvHouses: a.recv_houses || 1 });
        acq = { total: man(t.total), total_won: t.total, heavy: t.heavy, why: t.why, gift_part_won: t.gift.total, debt_part_won: t.debt ? t.debt.total : 0 };
      }
    }
    const dg = debt > 0 && a.donor_acqp > 0 && T.giftDebtGain ? T.giftDebtGain(a.value * 1e4, debt * 1e4, a.donor_acqp * 1e4) : null;
    const rows = [['증여재산가액', won(a.value)]].concat(debt ? [['넘기는 빚(부담부증여)', '-' + won(debt)]] : [], g.prior ? [['10년 안 이전 증여 합산', wonW(g.prior)]] : [], [['증여재산공제', '-' + wonW(g.ded)], ['과세표준', wonW(g.base)], ['산출세액', wonW(g.calc)]],
      g.surcharge ? [['세대생략 할증', wonW(g.surcharge)]] : [], g.priorTax ? [['이전에 낸 증여세', '-' + wonW(g.priorTax)]] : [], g.filing ? [['신고세액공제(3%)', '-' + wonW(g.filing)]] : [], [['증여세', wonW(g.tax)]], acq ? [['받는 사람 취득세(지방교육세 등 포함)', wonW(acq.total_won)]] : []);
    const steps = T.giftSteps ? T.stepRows(T.giftSteps(g, a.value * 1e4)) : null;   // 계산 과정 한 줄씩(계산식 · 조문)
    return { ok: true, value: { tax: man(g.tax), tax_won: g.tax, ded_won: g.ded, base_won: g.base, rate: g.rate, rel: g.relText, acq, debt_gain: dg ? { sale_won: dg.salePrice, acq_won: dg.acqPrice, gain_won: dg.gain, share: dg.share } : null, missing, rows, steps,
      calcView: steps ? { title: '증여세 계산', inputs: [{ label: '증여재산가액', value: won(a.value) }, { label: '관계', value: g.relText }], result: { label: '증여세', value: wonW(g.tax) }, rows: steps } : undefined },
      basis: [`관계: ${g.relText} — 증여재산공제 ${wonW(g.ded)}${g.prior ? '(10년 안 이전 증여와 합쳐 한 번만)' : ''}`, `과세표준 ${wonW(g.base)} · 세율 ${pct(g.rate)}`, acq ? `취득세: ${acq.why}` : ''].concat(debt && !dg ? ['부담부증여: 넘기는 빚 부분은 주는 분의 양도세 대상(donor_acqp 주는 분 취득가를 주면 차익 안분)'] : []).filter(Boolean),
      asOf: asOf(T), assume: [a.filed === 'n' ? '기한 안에 신고하지 않는다고 보고 신고세액공제를 빼지 않았어요' : '기한(증여일이 속한 달 말일부터 3개월) 안에 신고한다고 보고 3% 공제를 넣었어요', a.marriage === 'y' ? '혼인·출산 증여재산공제 1억 원을 더했어요' : ''].filter(Boolean),
      src: [{ t: '상속세 및 증여세법 제47·53·56·57·69조, 지방세법 제11조·제13조의2', url: LAWURL.gift }], screen: 'tax/#gift' };
  }

  /* ---------- 주택 수 판정(세금별) ---------- */
  const SINCE = ['pre0812', 'h2020', 'y2021'];   // tax/count/index.html since 선택지와 같음
  function houseCount(a, E) {
    const H = HC_(E); if (!H || !H.judge) return { ok: false, why: 'nodata' };
    const list = String(a.items || '').split(/[,\s]+/).filter(Boolean).map(s => s.split(':')).filter(x => H.KIND[x[0]]).slice(0, 12);
    if (!list.length) return need('items', '세대가 가진 것을 종류별로 알려 주세요(주택·분양권·입주권·오피스텔)', '분양권·입주권·오피스텔은 세금마다 주택 수에 들어가기도 하고 빠지기도 해서 종류를 알아야 판정할 수 있어요');
    /* tax/count/index.html norm 과 같은 기본값 */
    const items = list.map(x => ({ kind: x[0], since: SINCE.indexOf(x[1]) >= 0 ? x[1] : 'y2021', inh: 'no', price: 'gt3', area: 'metro', redev: false, rent: false, taxHome: '?', live: x[0] === 'offi' && /^(home|work)$/.test(x[2] || '') ? (x[2] === 'home' ? 'y' : 'n') : '?', small: false }));
    const R = H.judge(items, { buying: a.buying === 'y' });
    const taxes = (R.taxes || []).map(t => ({ tax: t.name, n: t.n, n_max: t.nMax, when: t.when, rows: (t.rows || []).map(r => ({ kind: H.KIND[items[r.i].kind], st: r.st, why: r.t || r.why || '' })) }));
    return { ok: true, value: { taxes, items: items.map(x => H.KIND[x.kind]) },
      basis: taxes.map(t => `${t.tax}: ${t.n === t.n_max ? t.n + '채' : t.n + '~' + t.n_max + '채(조건에 따라)'}`),
      asOf: `${H.AS_OF || ''} 기준 법령`, assume: ['취득 시기·가격·지역을 말하지 않은 항목은 화면 기본값(2021년 이후 취득·공시 3억 초과·수도권)으로 판정했어요 — 다르면 결과가 바뀔 수 있어요'],
      src: [{ t: (H.LAW && H.LAW.nm) || '소득세법 시행령 제154·155·167조의3, 지방세법 시행령 제28조의4', url: LAWURL.count }], screen: 'tax/count/' };
  }

  const DEFS = {
    property_tax: { t: '재산세(주택·상가·건물·토지 1년 보유세)', d: '재산세 1년치. 주택: pub 공시가격·one(1세대1주택 y/n) 필수, 작년 prev_pub·prev_tax. 상가·건물·토지: kind + bldg 건물 시가표준액·land 땅 공시지가 합계. 종부세는 comp_tax.',
      args: { pub: { type: 'money' }, one: { type: 'enum', opts: ['y', 'n'] }, prev_pub: { type: 'money' }, prev_tax: { type: 'int', min: 0, max: 9999999 }, kind: { type: 'enum', opts: ['house', 'comm', 'building', 'land', 'farmland'] }, bldg: { type: 'money' }, land: { type: 'money' }, land_kind: { type: 'enum', opts: ['sep', 'gen'] } },
      run: propertyTax },
    gift_tax: { t: '증여세 + 받는 사람 취득세(부담부증여 포함)', d: '증여세 + 받는 사람 취득세. value 시가·rel(spouse·child·minor·parent·relative·other) 필수. 빚 debt, 10년 안 prior, 취득세용 pub·code(또는 adj). 빠진 값은 missing.',
      args: { value: { type: 'money', req: 1 }, rel: { type: 'enum', req: 1, opts: ['spouse', 'child', 'minor', 'parent', 'relative', 'other'] }, debt: { type: 'int', min: 0, max: 9999999 }, prior: { type: 'int', min: 0, max: 9999999 }, prior_tax: { type: 'int', min: 0, max: 9999999 }, marriage: { type: 'enum', opts: ['y', 'n'] }, skip: { type: 'enum', opts: ['y', 'n'] }, filed: { type: 'enum', opts: ['y', 'n'] },
        house: { type: 'enum', opts: ['y', 'n'] }, pub: { type: 'money' }, code: { type: 'code' }, gu: { type: 'str' }, adj: { type: 'enum', opts: ['y', 'n'] }, donor_one: { type: 'enum', opts: ['y', 'n'] }, over85: { type: 'enum', opts: ['y', 'n'] }, recv_houses: { type: 'int', min: 1, max: 4 }, donor_acqp: { type: 'money' } },
      run: giftTax },
    house_count: { t: '세금별 주택 수 판정(분양권·입주권·오피스텔 포함 여부)', d: '세금별 주택 수 판정. items: house·presale·ticket·offi 를 쉼표로(시기 presale:y2021, 오피스텔 용도 offi:y2021:home|work), buying y 면 새 집 포함.',
      args: { items: { type: 'str', req: 1, max: 160 }, buying: { type: 'enum', opts: ['y', 'n'] } },
      run: houseCount }
  };
  const API = { DEFS, propertyTax, giftTax, houseCount, CLOSE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XTAX = API;
})(typeof window !== 'undefined' ? window : globalThis);
