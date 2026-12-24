/* 내 비서 도구 층 — 다주택 매도 순서 · 가족에게 넘기기(시세 매도·저가 양도·증여·상속) 비교 · engine #333 v2 도구 층
   같은 함수: 세금 화면 '다주택 매도 순서'(tax/tax-ui.js runOrder) T.compareOrders(houses, { today, start, interval, growth: 0 })
            · '양도·증여·상속 비교'(tax/transfer/transfer-ui.js run) X.compareTransfer(p) — 입력 모양·기본값도 화면과 같음.
   필수 입력이 없으면 { ok:false, why:'need', need, ask }. 금액 만 원. 브라우저 window.JDJ_XTAX2 · node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const TX = E => (E && E.T) || root.JDJ_TAX || req('../tax/tax-engine.js');
  const XE = E => (E && E.XFER) || root.JDJ_XFER || req('../tax/transfer-engine.js');
  const ISO = /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const MAN = 1e4, NAMES = ['집 A', '집 B', '집 C', '집 D', '집 E'];   // tax-ui NAMES 와 같음
  const won = w => { w = Math.round((+w || 0) / MAN); const e = Math.floor(Math.abs(w) / 1e4), r = Math.abs(w) % 1e4, s = w < 0 ? '-' : ''; return !w ? '0원' : s + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const need = (k, t, why) => ({ ok: false, why: 'need', need: [k], ask: { key: k, t, why: '이걸 여쭤보는 이유: ' + why } });
  const sdOf = code => /^11/.test(code) ? '서울' : /^41/.test(code) ? '경기' : /^28/.test(code) ? '인천' : '그 밖의 지역';
  const adjFn = (code, E) => d => code && E && E.ADJ && E.ADJ.isAdjusted ? E.ADJ.isAdjusted(sdOf(code), '', d, { code }) === true : false;
  /* houses: '산 날/산 값/지금 시세/산 개월/시군구코드[/조정 y|n]' 를 ; 로 — 예 '2015-03-10/50000/90000/60/11440; 2020-08-01/40000/52000/0/41273' */
  function parseHouses(s) {
    return String(s || '').split(/[;\n]/).map(x => x.trim()).filter(Boolean).slice(0, 5).map(x => { const p = x.split('/').map(v => v.trim());
      return { acq: p[0], acqp: +p[1], price: +p[2], rsm: p[3] === '' || p[3] == null ? null : +p[3], code: /^\d{5}$/.test(p[4] || '') ? p[4] : '', adj: /^[yn]$/.test(p[5] || '') ? p[5] : /^[yn]$/.test(p[4] || '') ? p[4] : '' }; });   // 다섯째 칸에 코드 대신 조정 y/n 만 줘도 됨
  }
  function sellOrder(a, E) {
    const T = TX(E); if (!T || !T.compareOrders) return { ok: false, why: 'nodata' };
    const hs = parseHouses(a.houses);
    if (hs.length < 2) return need('houses', '가진 집을 두 채 이상, 집마다 산 날·산 값·지금 시세·실제 산 기간·지역을 알려 주세요', '파는 순서에 따라 어느 집이 비과세·중과·장기보유특별공제를 받는지가 달라져 세금이 수천만 원씩 바뀌어요');
    const bad = hs.findIndex(h => !ISO.test(h.acq) || !(h.acqp > 0) || !(h.price > 0) || h.rsm == null || (!h.code && !h.adj));
    if (bad >= 0) return need('houses', `${NAMES[bad]}의 산 날(YYYY-MM-DD)·산 값·지금 시세·실제 산 개월·지역(시·군·구)을 모두 알려 주세요`, '한 채라도 빠지면 그 집 차례의 세금을 계산할 수 없어요');
    const today = (E && E.today) || new Date().toISOString().slice(0, 10), start = ISO.test(String(a.start || '')) ? a.start : T.addMonths(today, 1);   // 화면 기본값: 한 달 뒤
    const interval = a.interval == null ? 12 : a.interval;   // 화면 기본값 12개월
    const houses = hs.map((h, i) => { const af = h.adj ? (() => h.adj === 'y') : adjFn(h.code, E);
      return { name: NAMES[i], acqDate: h.acq, acqPrice: h.acqp * MAN, price: h.price * MAN, expenses: 0, residMonths: h.rsm, living: h.rsm > 0, acqAdj: h.adj ? h.adj === 'y' : af(h.acq), adjAt: h.adj ? () => h.adj === 'y' : af }; });
    const C = T.compareOrders(houses, { today, start, interval, growth: 0 });
    const row = r => ({ order: r.sales.map(s => s.name).join(' → '), total_won: r.total, sales: r.sales.map(s => ({ name: s.name, date: s.date, tax_won: s.r.total, exempt: s.r.exempt || '' })) });
    return { ok: true, value: { best: row(C.best), worst: row(C.worst), diff_won: C.worst.total - C.best.total, all: C.results.slice(0, 6).map(r => ({ order: r.sales.map(s => s.name).join(' → '), total_won: r.total })), reason: C.reason, houses: hs.map((h, i) => `${NAMES[i]}: ${h.acq} 취득·${h.acqp}만→${h.price}만`) },
      basis: [`가장 적은 순서 ${row(C.best).order} — 합계 ${won(C.best.total)}`, `가장 많은 순서와 차이 ${won(C.worst.total - C.best.total)}`].concat(C.reason.slice(0, 2)),
      asOf: `세법 기준일 ${T.AS_OF}`, assume: [`첫 매도 ${start}부터 ${interval}개월 간격으로 판다고 봤어요(화면 기본값)`, '시세는 지금 값 그대로(오르내림 0), 필요경비 0으로 계산했어요'], src: [{ t: '소득세법 제89·95·104조', url: 'https://www.law.go.kr/법령/소득세법' }], screen: 'tax/#order' };
  }
  function familyTransfer(a, E) {
    const X = XE(E), T = TX(E); if (!X || !X.compareTransfer || !T) return { ok: false, why: 'nodata' };
    if (!(a.market > 0)) return need('market', '그 집 지금 시세는 얼마인가요?', '양도·증여·상속 세금이 모두 시세로 매겨져요');
    if (!(a.pub > 0)) return need('pub', '공시가격은 얼마인가요?', '증여·상속 취득세와 상속 때 보유세가 공시가격으로 매겨져요');
    if (!ISO.test(String(a.acq_date || '')) || !(a.acqp > 0)) return need(!ISO.test(String(a.acq_date || '')) ? 'acq_date' : 'acqp', '부모님이 그 집을 산 날과 산 값은요?', '시세로 팔거나 싸게 넘길 때 양도세가 차익과 보유 기간으로 정해져요');
    if (!(a.owner_houses >= 1)) return need('owner_houses', '부모님 세대가 가진 집은 몇 채인가요?', '1세대 1주택이면 양도세 비과세·증여 취득세 중과 제외가 달라져요');
    const today = (E && E.today) || new Date().toISOString().slice(0, 10), af = a.code ? adjFn(a.code, E) : () => false;
    const acqAdj = a.acq_adj === 'y' ? true : a.acq_adj === 'n' ? false : af(a.acq_date), adjNow = af(today) === true;
    /* transfer-ui.js run() 과 같은 모양·기본값(st = { hs:1, minor:0, ch:0, kids:1, pa:0 }, 싼 값 비우면 시세의 80%) */
    const p = { today, market: a.market * MAN, std: a.pub * MAN, over85: a.over85 === 'y', adjNow,
      owner: { acqDate: a.acq_date, acqPrice: a.acqp * MAN, expenses: 0, residMonths: a.rs_months || 0, houses: a.owner_houses, acqAdj: acqAdj === true, saleAdj: adjNow },
      child: { minor: a.child_minor === 'y', houses: a.child_houses || 0, prior: (a.prior || 0) * MAN },
      low: { price: (a.low_price || Math.round(a.market * 0.8)) * MAN }, gift: { debt: (a.gift_debt || 0) * MAN },
      inh: { other: (a.inh_other || 0) * MAN, fin: (a.inh_fin || 0) * MAN, debt: 0, funeral: 0, spouse: a.spouse === 'y', spouseGets: null, children: a.kids == null ? 1 : a.kids, parents: 0, minorAges: [], elderly: 0, disabledYears: 0, cohab: false } };
    const R = X.compareTransfer(p);
    const NM = { sell: '제3자에게 시세대로 팔기', low: '자녀에게 싸게 팔기', gift: '자녀에게 증여', inherit: '상속까지 보유' };
    const paths = R.paths.map(x => ({ way: NM[x.key] || x.key, key: x.key, family_won: x.family, owner_won: x.owner && x.owner.total, child_won: x.recv && x.recv.total, items: [].concat((x.owner && x.owner.items) || [], (x.recv && x.recv.items) || []).slice(0, 5).map(i => ({ name: i.name || i.k || i.t, won: i.v })) }));
    return { ok: true, value: { paths, best: R.best ? NM[R.best.key] : '', assumptions: (R.assumptions || []).slice(0, 4) },
      basis: paths.filter(x => x.family_won != null).map(x => `${x.way}: 가족 전체 세금 ${won(x.family_won)}`), asOf: `세법 기준일 ${T.AS_OF}`,
      assume: [a.low_price ? '' : '싸게 파는 값은 시세의 80%로 봤어요(화면 기본값)', a.kids == null ? '상속인은 자녀 1명으로 봤어요(화면 기본값)' : '', '상속은 지금 시세로 상속된다고 보고 계산했어요'].filter(Boolean),
      src: [{ t: '소득세법 제101조·상속세 및 증여세법 제35·47·53조·지방세법 제10조의3', url: 'https://www.law.go.kr/' }], screen: 'tax/transfer/' };
  }
  const DEFS = {
    sell_order: { t: '다주택 매도 순서별 양도세 비교', d: "2~5채 중 무엇부터 팔지. houses: '산 날/산 값/시세/산 개월/시군구코드[/조정 y|n]'를 ; 로. start 첫 매도일, interval 간격 개월(기본 12).",
      args: { houses: { type: 'str', req: 1, max: 300 }, start: { type: 'when' }, interval: { type: 'int', min: 0, max: 60 } }, run: sellOrder },
    family_transfer: { t: '자녀에게 넘기기 비교(시세 매도·저가 양도·증여·상속)', d: 'market 시세·pub 공시가격·acq_date·acqp·owner_houses 필수. code 또는 acq_adj, rs_months, child_minor·child_houses·prior·low_price·gift_debt·kids·spouse 선택.',
      args: { market: { type: 'money', req: 1 }, pub: { type: 'money' }, acq_date: { type: 'when' }, acqp: { type: 'money' }, owner_houses: { type: 'int', min: 1, max: 4 }, rs_months: { type: 'int', min: 0, max: 720 }, code: { type: 'code' }, acq_adj: { type: 'enum', opts: ['y', 'n'] }, over85: { type: 'enum', opts: ['y', 'n'] },
        child_minor: { type: 'enum', opts: ['y', 'n'] }, child_houses: { type: 'int', min: 0, max: 3 }, prior: { type: 'int', min: 0, max: 9999999 }, low_price: { type: 'money' }, gift_debt: { type: 'int', min: 0, max: 9999999 }, kids: { type: 'int', min: 0, max: 10 }, spouse: { type: 'enum', opts: ['y', 'n'] }, inh_other: { type: 'int', min: 0, max: 99999999 }, inh_fin: { type: 'int', min: 0, max: 99999999 } }, run: familyTransfer }
  };
  const API = { DEFS, sellOrder, familyTransfer, parseHouses };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XTAX2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
