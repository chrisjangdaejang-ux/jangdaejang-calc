/* 내 비서 도구 — 전세대출 보증기관별 한도 비교(jeonse_loan). 전세 화면 '보증기관별 한도 비교'와 같은 함수 assets/jeonse-guar.js(JDJ_JGUAR.compare) 그대로 — 숫자 같음.
   필수: deposit(보증금 만원). 지역은 code(시군구 코드) 또는 region(metro/local)+reg. 소득·나이·신혼·금리는 있으면 넣고, 없으면 그 기준을 빼고 계산(빠진 기준은 assume 에).
   시험: node tools/jeonse-guar-test.js · tools/jeonse-guar-tool-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const JG = () => root.JDJ_JGUAR || req('./jeonse-guar.js');
  function run(a, E) {
    const J = JG(); if (!J) return { ok: false, why: 'nodata' };
    if (!(a.deposit > 0)) return { ok: false, why: 'need', need: ['deposit'], ask: { key: 'deposit', t: '전세 보증금은 얼마인가요?', why: '이걸 여쭤보는 이유: 보증기관 한도는 보증금의 80~90%와 금액 상한 중 작은 값이라 보증금이 있어야 계산할 수 있어요' } };
    /* 수도권인지는 집이 있는 곳의 지역 코드로 정함(AI 가 적은 metro/local 보다 먼저 — '부산 해운대구'를 수도권으로 계산하던 것, 1/2 실제 AI). 코드가 없으면 시·군·구 이름(gu)으로 찾음 */
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '', sd = '';
    if (!code && a.gu) { const G = (E && E.G) || root.JDJ_GUIDE_CORE || req('./guide-core.js'); let x = null; try { x = G && G.extract ? G.extract(String(a.gu), { sgg: (E && E.sggList) || [], sido: (E && E.sidoList) || [] }) : null; } catch (e) { x = null; }
      const L = x && x.region && x.region.code ? [x.region] : x && x.cityChoice && !x.cityChoice.amb && Array.isArray(x.cityChoice.districts) ? x.cityChoice.districts : []; if (L.length === 1) code = String(L[0].code); else if (L.length) sd = String(L[0].code); else if (x && x.sido) sd = ((E && E.sggList) || []).filter(g => g.sido === (x.sido.name || x.sido)).map(g => String(g.code))[0] || ''; }
    let region = code || sd ? (/^(11|28|41)/.test(code || sd) ? 'metro' : 'local') : a.region, reg = a.reg === 'y';
    if (code && E && E.ADJ && E.ADJ.isAdjusted) reg = E.ADJ.isAdjusted('', a.gu || '', E.today, { code }) === true;
    if (!region) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '전셋집이 수도권(서울·인천·경기)인가요, 수도권 밖인가요?', why: '이걸 여쭤보는 이유: 보증 한도가 수도권 4억·지방 3.2억(HUG)처럼 달라요' } };
    const houses = a.houses == null ? 0 : +a.houses, date = a.date || (E && E.today) || undefined;
    const R = J.compare({ deposit: a.deposit, region, reg, houses, income: a.income, age: a.age, newlywed: a.newlywed === 'y', rate: a.rate, date });
    const M = J.man, rows = R.rows.map(r => r.pending ? { label: r.org, value: r.ok === false ? '어려워요' : r.capOnly ? `상한 ${M(r.limit)}` : '공식 기준 확인 중', note: [r.ok === false ? r.reasons.join(' ') : r.capOnly ? r.cap.t + ' — 실제 대출액은 은행 심사, 상세 산식 확인 중' : ''].concat((r.facts || []).map(f => f.t), [`보증비율 ${Math.round(r.guar * 100)}%`, `${r.official.ask} · ${r.official.url}`]).filter(Boolean).join(' · ') } : ({ label: r.org + (r.state === '확인 필요' ? ' (확인 필요)' : ''), value: r.ok ? M(r.limit) : '어려워요', note: r.ok ? `${r.parts.map(p => p.k + ' ' + M(p.v)).join(' · ')} 중 가장 작은 값 · 보증비율 ${Math.round(r.guar * 100)}%(${r.guarWhy}) → 보증금액 ${M(r.guarAmt)}` : r.reasons.join(' ') }));
    const best = R.rows.find(r => r.key === R.best);
    return { ok: true, value: { rows: R.rows.map(r => r.pending ? { org: r.org, product: r.product, pending: true, ok: r.ok, cap: r.capOnly ? r.limit : null, reasons: r.reasons, facts: (r.facts || []).map(f => f.t), guar: r.guar, msg: r.msg, official: r.official.url } : { org: r.org, product: r.product, ok: r.ok, limit: r.limit, guar: r.guar, guar_amt: r.guarAmt, binding: r.binding || '', reasons: r.reasons, state: r.state }), best: best ? best.org : '',
        calcView: { title: '전세대출 보증기관별 한도 비교', inputs: [{ label: '전세 보증금', value: M(a.deposit) }, { label: '지역', value: (region === 'metro' ? '수도권' : '수도권 밖') + (reg ? ' · 규제지역' : '') }, { label: '세대가 가진 집', value: houses >= 2 ? '2채 이상' : houses === 1 ? '1채' : '없음' }].concat(a.income ? [{ label: '부부 합산 연소득', value: M(a.income) }] : [], a.age ? [{ label: '만 나이', value: a.age + '세' }] : [], a.newlywed === 'y' ? [{ label: '신혼부부', value: '예' }] : []),
          result: { label: '가장 큰 한도', value: best ? `${best.org} ${M(best.limit)}` : '보증 어려워요', note: '규칙상 최대치 — 은행·보증기관 심사로 확정' }, rows } },
      basis: R.rows.map(r => r.pending ? `${r.org}: ${r.ok === false ? '어려움 — ' + r.reasons.join(' ') : r.capOnly ? r.msg : r.msg + '(대출 가능액은 공식 원문 확인 전이라 말하지 않아요)'}` : `${r.org}: ${r.ok ? M(r.limit) + '(' + r.binding + ')' : '어려움 — ' + r.reasons.join(' ')}${r.state === '확인 필요' ? ' · 확인 필요' : ''}`),
      asOf: `보증기관 규칙 확인 ${R.asOf}`, assume: [a.income ? (R.input.rateAssumed ? '대출 금리를 말하지 않아 연 4.0%로 가정해 HUG 소득 기준(이자 ≤ 연소득 40%)을 계산했어요' : '') : '연소득을 말하지 않아 HUG 소득 기준(이자 ≤ 연소득 40%)은 빼고 계산했어요', a.age ? '' : '나이를 말하지 않아 청년가구(만 19~34세) 기준은 넣지 않았어요', 'HF·SGI서울보증은 공식으로 확인된 규칙(1주택자 수도권·규제지역 2억 원 상한, HF 최대 보증금액 4억 원·보증금 상한)만 말하고, 그 밖의 대출 가능액은 은행이나 각 기관에 문의하도록 안내하세요 — HF 4억은 보증금액 상한이지 대출금 상한이 아니에요'].filter(Boolean).concat(R.common.map(c => c.t)),
      src: Object.keys(R.SRC).map(k => ({ t: R.SRC[k].org + ' — ' + R.SRC[k].title, url: R.SRC[k].url })).concat(R.rows.filter(r => r.pending).map(r => ({ t: r.official.t, url: r.official.url }))), screen: 'jeonse/#jgSec' };
  }
  const DEFS = {
    jeonse_loan: { t: '전세대출 보증기관별 한도 비교(HUG·HF·SGI)', d: '전세대출을 얼마까지 받을 수 있는지 보증기관 3곳을 나란히. deposit 보증금 필수, gu 집이 있는 시·군·구(사용자가 말한 곳 그대로 — 수도권인지는 프로그램이 정함). 곳을 말하지 않고 수도권·지방이라고만 했을 때만 region, houses 0/1/2, income 부부합산 연소득·age·newlywed y·rate 금리(%) 있으면.',
      args: { deposit: { type: 'money', req: 1 }, code: { type: 'code' }, gu: { type: 'str' }, region: { type: 'enum', opts: ['metro', 'local'] }, reg: { type: 'enum', opts: ['y', 'n'] }, houses: { type: 'int', min: 0, max: 2 }, income: { type: 'money' }, age: { type: 'int', min: 15, max: 100 }, newlywed: { type: 'enum', opts: ['y', 'n'] }, rate: { type: 'int', min: 1, max: 15, dec: 1 }, date: { type: 'when' } },
      run }
  };
  const API = { DEFS, run };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XJEONSE = API;
})(typeof window !== 'undefined' ? window : globalThis);
