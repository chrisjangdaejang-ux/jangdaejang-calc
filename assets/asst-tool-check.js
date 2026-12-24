/* 내 비서 도구 층 — 매물 가격 확인(이 아파트 매물 가격, 적당한가요?) · engine #333 v2 도구 층
   같은 함수: 매물 가격 확인 화면(check/index.html evalApt)이 부르는 assets/check-core.js aptEval(평형 고르기·같은 평형 → 비슷한 평형 → 같은 동 다른 단지 순으로 넓혀 비교·층 보정)
             + diffWord·rankText(화면 큰 문장과 같은 글). 자료: 같은 구 단지 파일(내 비서 E.loadUnits = 화면 P.loadSgg 와 같은 파일).
   필수: danji(danji_find 결과)·price(매물 가격 만 원). 아파트 매매만(전세·월세 매물 평가는 화면 안내). 브라우저 window.JDJ_XCHK · node require */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const CK_ = E => (E && E.CK) || root.JDJ_CHECK || req('./check-core.js');
  const MC = E => (E && E.M) || root.JDJ_MINE || req('./mine-core.js');
  const won = m => { m = Math.round(+m || 0); const e = Math.floor(m / 1e4), r = m % 1e4; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; };
  async function priceCheck(a, E) {
    const CK = CK_(E), M = MC(E); if (!CK || !CK.aptEval || !M) return { ok: false, why: 'nodata' };
    if (!a.danji) return { ok: false, why: 'need', need: ['danji'], ask: { key: 'danji', t: '어느 아파트 매물인가요? (danji_find 로 먼저 찾기)', why: '이걸 여쭤보는 이유: 같은 단지·같은 평형 실거래와 비교해야 가격을 판단할 수 있어요' } };
    if (!(a.price > 0)) return { ok: false, why: 'need', need: ['price'], ask: { key: 'price', t: '매물 가격(호가)은 얼마인가요?', why: '이걸 여쭤보는 이유: 그 가격을 최근 실거래와 견줘요' } };
    let units = null; try { units = E && E.loadUnits ? await E.loadUnits(a.danji.code) : null; } catch (e) { units = null; }
    if (!units) return { ok: false, why: 'nodata' };
    const d = a.danji, bands = units.filter(u => u[0] === d.code && u[1] === d.dong && u[2] === d.apt && (!d.jibun || String(u[8] || '') === String(d.jibun))).sort((x, y) => x[4] - y[4]);
    if (!bands.length) return { ok: false, why: 'notfound' };
    const months = (E && E.months) || (E && E.ix && E.ix.months) || [], to = String(months[months.length - 1] || '');
    const X = CK.aptEval({ M, bands, units, band: a.band || bands[0][3], area: a.area || 0, shownArea: a.area ? 0 : +bands[0][4], months, to, price: a.price, kind: 'sale', floor: a.floor || null, word: '' });
    if (!X) return { ok: false, why: 'nodata', value: { msg: '이 단지는 개별 실거래 자료가 아직 없어 비교할 수 없어요(매물 가격 확인 화면과 같음)' } };
    const r = X.r, dw = r ? CK.diffWord(r.diff, '최근 거래') : { text: '' };
    return { ok: true, value: { apt: d.apt, dong: d.dong, area: X.area, price: a.price, verdict: dw.text || '비교할 거래가 없어요', dir: dw.dir || '', diff_pct: r && r.diff != null ? Math.round(r.diff * 1000) / 10 : null,
        base: r ? r.base : null, n: r ? r.n : 0, from: r ? r.from : '', to: r ? r.to : '', lo: r ? r.lo : null, hi: r ? r.hi : null, rank: r ? CK.rankText(r, a.price) : '', scope: X.scope,
        floor_adj: r && r.ff && r.ff.ok ? r.ff.factor : null, latest: X.latest ? { date: X.latest.d, amt: X.latest.amt, area: X.latest.area, floor: X.latest.floor } : null, direct_n: X.directDeals.length },
      basis: r ? [`${r.from}~${r.to} 계약 ${r.n}건 ㎡당 중간값 × 전용 ${X.area}㎡ = 비교 기준 ${won(r.base)}${r.ff && r.ff.ok ? `(층 보정 ${r.ff.factor.toFixed(3)}배)` : ''}`, X.scope === 'similar' ? '이 평형 거래가 적어 비슷한 평형(전용 ±15%)까지 합쳤어요' : X.scope === 'near' ? '이 단지 거래가 적어 같은 동 같은 평형대 다른 단지 거래로 비교했어요' : ''].filter(Boolean) : ['최근 12개월 이 평형 매매가 없어요'],
      asOf: r ? `${r.from}~${r.to} 실거래` : '', assume: ['직거래는 비교에서 빼요', '호가가 아닌 실거래와 비교해요'], src: [{ t: '국토교통부 아파트 매매 실거래가', url: 'https://rt.molit.go.kr/' }], screen: 'check/' };
  }
  const DEFS = { price_check: { t: '아파트 매물 가격 확인(최근 실거래 대비 높은지·낮은지)', d: 'danji(danji_find 결과)·price(매물 가격 만 원) 필수, area 전용㎡·floor 층 선택.',
    args: { danji: { type: 'danji' }, price: { type: 'money' }, area: { type: 'int', min: 10, max: 300, dec: 1 }, floor: { type: 'int', min: 1, max: 99 } }, run: priceCheck } };
  const API = { DEFS, priceCheck };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XCHK = API;
})(typeof window !== 'undefined' ? window : globalThis);
