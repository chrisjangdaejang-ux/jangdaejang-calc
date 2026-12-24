/* 내 비서 도구 층 — 빌라·오피스텔 개별 건물 시세(이름·지번으로) · engine #333 v2 도구 층
   같은 함수·같은 파일: 내 집 시세 빌라 탭(assets/villa-view.js pick — villa-core search·tradesOf·markHighs·repArea·highs·n12)
                       오피스텔 탭(assets/offi-view.js — offi-core search·priceSeries·latest·lastAny·trades·rentNow).
   자료: villa/{구}.json(건물 목록 b) · villa/h/{구}.json(전체 기간 매매 ta) · offi/{구}.json(units) — 국토교통부 실거래 그대로.
   필수: kind(villa·offi)·지역(code 또는 region)·q(건물 이름 또는 '동 지번'). 못 찾으면 후보 이름을 돌려줘요(지어내지 않음).
   브라우저 window.JDJ_XBLD · node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const VC = E => (E && E.VILLA) || root.JDJ_VILLA || req('./villa-core.js');
  const OC = E => (E && E.OFFI) || root.JDJ_OFFI || req('./offi-core.js');
  const ADT = E => (E && E.ADT) || root.JDJ_ADATA || req('./asst-data-tools.js');
  const need = (k, t, why) => ({ ok: false, why: 'need', need: [k], ask: { key: k, t, why: '이걸 여쭤보는 이유: ' + why } });
  async function codeOf(a, E) {
    if (/^\d{5}$/.test(String(a.code || ''))) return String(a.code);
    if (!a.region) return '';
    const X = ADT(E); let IX = null; try { IX = E ? (E.ix || (E.ixP ? await E.ixP() : null)) : null; } catch (e) {}
    const R = X && X.regionOf ? X.regionOf({ region: a.region }, E, IX) : null; return R && R.code ? R.code : '';
  }
  const L = async (E, p) => { try { return E && E.loadAux ? await E.loadAux(p) : null; } catch (e) { return null; } };
  async function buildingPrice(a, E) {
    if (a.kind !== 'villa' && a.kind !== 'offi') return need('kind', '빌라(연립·다세대)인가요, 오피스텔인가요?', '빌라와 오피스텔은 실거래 자료가 따로 있어요');
    const code = await codeOf(a, E); if (!code) return need('region', '그 건물은 어느 시·군·구에 있나요?', '건물 실거래는 시·군·구 파일에서 찾아요');
    if (!a.q) return need('q', '건물 이름이나 동·지번(예: 공덕동 111-4)을 알려 주세요', '같은 동에도 건물이 수백 개라 이름이나 지번이 있어야 그 건물 거래를 찾아요');
    if (a.kind === 'villa') {
      const V = VC(E); const DOC = await L(E, 'villa/' + code), H = await L(E, 'villa/h/' + code);
      if (!V || !DOC || !DOC.b) return { ok: false, why: 'nodata', value: { code } };
      const hits = V.search(DOC.b, String(a.q), 12);
      if (!hits.length) return { ok: false, why: 'notfound', value: { code, q: a.q } };
      const b = hits[0], to = (H && H.to) || '', tr = V.markHighs(V.tradesOf(b, H)), area = V.repArea(b, tr, to), hi = V.highs(tr, to), n1 = V.n12(tr, to);
      const list = (tr && tr.list) || [];
      return { ok: true, value: { kind: '빌라', name: V.nameOf(b), dong: b.d, jibun: b.j, built: b.y || null, type: b.t || '', rep_area: area, last: b.p ? { amt: b.p, date: b.dt, area: b.a, floor: b.f } : null, ppy: b.pp || null,
          trades12: n1, high: hi && hi.hi ? { amt: hi.hi.amt, date: hi.hi.ymd, area: hi.hi.area } : null, high1y: hi && hi.hi1 ? { amt: hi.hi1.amt, date: hi.hi1.ymd, area: hi.hi1.area } : null,
          recent: list.slice(0, 5).map(t => ({ date: t.ymd, amt: t.amt, area: t.area, floor: t.floor, direct: !!t.direct })), others: hits.slice(1, 4).map(x => `${x.d} ${V.nameOf(x)}`) },
        basis: [`${b.d} ${V.nameOf(b)}(${b.y || '-'}년) 최근 실거래 ${b.p ? b.p + '만 원' : '-'}${b.dt ? ` · ${b.dt}` : ''} · 최근 1년 ${n1}건`], asOf: to ? `자료 ${to}까지 계약` : '',
        assume: hits.length > 1 ? ['이름이 비슷한 건물이 여럿이라 거래가 가장 많은 곳을 골랐어요(others 참고)'] : [], src: [{ t: '국토교통부 연립다세대 매매 실거래가', url: 'https://rt.molit.go.kr/' }], screen: `mine/?k=villa&g=${code}` };
    }
    const O = OC(E); const J = await L(E, 'offi/' + code);
    if (!O || !J || !J.units) return { ok: false, why: 'nodata', value: { code } };
    const hits = O.search(J.units, String(a.q), 12);
    if (!hits.length) return { ok: false, why: 'notfound', value: { code, q: a.q } };
    const u = hits[0], ps = O.priceSeries(u, J), last = O.latest(ps.s, ps.months), any = O.lastAny(ps.s, ps.months), tr = O.trades(u), rn = O.rentNow(u, J);
    return { ok: true, value: { kind: '오피스텔', name: O.nameOf(u), dong: u.d, jibun: u.j, built: u.by || null, area: u.a, price3m: last ? { v: last.v, at: last.at } : null, last_any: any ? { v: any.v, at: any.at } : null,
        recent: tr.slice().sort((x, y) => String(y.date).localeCompare(String(x.date))).slice(0, 5).map(t => ({ date: t.date, amt: t.amt, area: t.area, floor: t.floor, high: t.hi, direct: t.direct })), rent: rn, others: hits.slice(1, 4).map(x => `${x.d} ${O.nameOf(x)}`) },
      basis: [`${u.d} ${O.nameOf(u)} 매매 ${last ? `${last.at} ${last.v}` : any ? `${any.at} ${any.v}` : '-'} (오피스텔 탭 시세 칸과 같은 값·단위)`], asOf: J.to ? `자료 ${J.to}까지 계약` : '',
      assume: hits.length > 1 ? ['이름이 비슷한 건물이 여럿이라 거래가 가장 많은 곳을 골랐어요(others 참고)'] : [], src: [{ t: '국토교통부 오피스텔 매매·전월세 실거래가', url: 'https://rt.molit.go.kr/' }], screen: `mine/?k=offi&g=${code}` };
  }
  const DEFS = {
    building_price: { t: '빌라·오피스텔 개별 건물 시세(이름·지번)', d: 'kind(villa·offi)·code 또는 region·q(건물 이름이나 동 지번) 필수.',
      args: { kind: { type: 'enum', opts: ['villa', 'offi'] }, code: { type: 'code' }, region: { type: 'str', max: 40 }, q: { type: 'str', max: 60 } }, run: buildingPrice }
  };
  const API = { DEFS, buildingPrice };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XBLD = API;
})(typeof window !== 'undefined' ? window : globalThis);
