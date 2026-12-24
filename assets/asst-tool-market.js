/* 내 비서 도구 층 — 상권 지표(상가·오피스 공실률·임대료·수익률 + 서울 상권 매출) · engine #333 v2 도구 층(도구 층 담당, 대표 12/24 08:49)
   같은 자료·같은 함수: 상가·건물 화면(comm-view.js)이 쓰는 공개 파일 comm/{시·군·구}.json 의 rone(한국부동산원 상업용부동산 임대동향)·sk(서울 상권)를
   JDJ_COMM.roneRows · roneVal · skRows · skSummary 로 그대로 읽어요(새 계산 없음).
   독립 검증 12/24 04:33 원문 검토(S14248-P10): public_stats shop 은 '임대료·공실 준비 중'인데 같은 턴 consult_topic 은 공실률을 말해 답이 서로 어긋났던 것 — 이 도구 하나로 같은 값.
   자료가 없으면 지어내지 않고 { ok:false, why:'nodata' } · 지역을 모르면 { need:['region'] }.
   브라우저 window.JDJ_XMKT · node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const K_ = E => (E && E.COMM) || root.JDJ_COMM || req('./comm-core.js');
  const ADT = E => (E && E.ADT) || root.JDJ_ADATA || req('./asst-data-tools.js');
  async function ixOf(E) { try { return E ? (E.ix || (E.ixP ? await E.ixP() : null)) : null; } catch (e) { return null; } }
  async function commMarket(a, E) {
    const K = K_(E); if (!K || !K.roneRows) return { ok: false, why: 'nodata' };
    let code = /^\d{5}$/.test(String(a.code || '')) ? String(a.code) : '', name = '';
    if (!code && a.region) { const X = ADT(E), IX = await ixOf(E), R = X && X.regionOf ? X.regionOf({ region: a.region }, E, IX) : null; if (R && R.code) { code = R.code; name = R.name; } }
    if (!code) return { ok: false, why: 'need', need: ['region'], ask: { key: 'region', t: '어느 시·군·구 상권인가요?', why: '이걸 여쭤보는 이유: 공실률·임대료는 한국부동산원이 상권(지역)별로 발표해서 시·군·구를 알아야 그 지역 값을 찾아요' } };
    let DOC = null; try { DOC = E && E.loadAux ? await E.loadAux('comm/' + code) : null; } catch (e) { DOC = null; }
    if (!DOC) return { ok: false, why: 'nodata', value: { code } };
    const want = a.type ? String(a.type) : '';
    const rone = K.roneRows(DOC.rone).map(x => ({ area: x.area, how: K.HOW[x.how] || x.how, items: x.items.filter(i => !want || i.typ.indexOf(want) >= 0).map(i => ({ type: i.typ, metric: K.RMET[i.met] || i.met, value: K.roneVal(i), raw: i.v, unit: i.unit, at: i.at })) })).filter(x => x.items.length);
    const sks = K.skSummary ? K.skSummary(DOC.sk) : null, skr = K.skRows ? K.skRows(DOC.sk).slice(0, 5) : [];
    if (!rone.length && !sks) return { ok: false, why: 'nodata', value: { code, msg: '이 지역은 한국부동산원 상권 조사 지역과 이어지는 곳이 없어요(공식 경계 자료가 없어 이름이 같은 상권만 이어요)' } };
    const at = rone.length ? rone[0].items.map(i => i.at).filter(Boolean).sort().pop() || '' : '';
    return { ok: true, value: { code, name, rone: rone.slice(0, 4), seoul_sk: sks ? { n: sks.n, up: sks.up, down: sks.down, q: K.qLabel ? K.qLabel(sks.q) : sks.q, top: skr.map(x => ({ name: x.name, kind: x.kind, change: x.c, stores: x.stores, open: x.open, close: x.close })) } : null },
      basis: rone.slice(0, 2).map(x => `${x.area}: ${x.items.slice(0, 3).map(i => `${i.type} ${i.metric} ${i.value}`).join(' · ')}`).concat(sks ? [`서울시 지정 상권 ${sks.n}곳 중 매출 증가 ${sks.up}곳·감소 ${sks.down}곳`] : []),
      asOf: at ? `한국부동산원 상업용부동산 임대동향 ${at}` : '', assume: ['부동산원 조사 지역(상권)은 공식 경계 자료가 없어 이 시·군·구 이름·동 이름과 같은 상권만 이어 보여 드려요(상가·건물 화면과 같음)', '소득·투자수익률은 분기 값이에요(최근 1년 합이 있으면 함께)'],
      src: [{ t: '한국부동산원 상업용부동산 임대동향조사(R-ONE)', url: 'https://www.reb.or.kr/r-one/' }].concat(sks ? [{ t: '서울시 상권분석서비스', url: 'https://golmok.seoul.go.kr/' }] : []), screen: 'comm/' };
  }
  const DEFS = {
    comm_market: { t: '상권 지표(상가·오피스 공실률·임대료·수익률, 서울 상권 매출 변화)', d: '상가·오피스·건물 공실률·임대료·수익률·상권 분위기 질문에 먼저(public_stats shop 은 음식점 개업·폐업·생활인구). code(시·군·구 5자리) 또는 region 이름, type 으로 거르기(중대형상가·소규모상가·집합상가·오피스). 값은 한국부동산원 분기 발표 그대로(at 분기)이고 상가·건물 화면과 같은 자료. 없으면 nodata — 지어내지 않기.',
      args: { code: { type: 'code' }, region: { type: 'str', max: 40 }, type: { type: 'enum', opts: ['중대형상가', '소규모상가', '집합상가', '오피스'] } },
      run: commMarket }
  };
  const API = { DEFS, commMarket };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XMKT = API;
})(typeof window !== 'undefined' ? window : globalThis);
