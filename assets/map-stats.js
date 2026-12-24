/* 집예보 지도 '지역 분석' 통계 층 — 통계 모음(assets/stats-catalog.js)의 시·군·구 통계 중 지도에 없던 것을 같은 지도에서 고르게 한다.
   대표 12/25 08:18 '모든 통계가 지도로도 나와야 하는데'.
   숫자는 새로 만들지 않고 다른 화면·AI 비서와 같은 함수 결과를 그대로 쓴다:
     1·2인 세대·노후 주택·빈집·출퇴근·전세보증 사고 = assets/region-stats-core.js query (AI 도구 region_stats·통계 모음 '바로 보기'와 같은 함수)
     시장 온도 = assets/temp-core.js region·summary (시장 온도 화면·지역 분석 칸과 같은 함수)
     공매 물건 = assets/onbid-view.js get (지역 분석 칸·AI 비서와 같은 함수)
   window.JDJ_MAPST / node require — 시험 tools/map-stats-test.js */
(function (root) {
  'use strict';
  const RS = () => root.JDJ_RSTAT || (typeof require === 'function' ? require('./region-stats-core.js') : null);
  const ON = () => root.JDJ_ONBID || (typeof require === 'function' ? require('./onbid-view.js') : null);
  const TP = () => root.JDJ_TEMP || null;
  /* id = 지도 주소 ?ri= 값 · cat = 통계 모음 항목 id(같은 통계) · tone 'seq' 값 크기 · 'lvl' 단계(시장 온도) */
  const LAYERS = [
    { id: 'hh', cat: 'hh', t: '1·2인 세대', d: '주민등록 세대 중 혼자·둘이 사는 세대 비율', kind: 'rs' },
    { id: 'age', cat: 'age', t: '노후 주택', d: '전체 주택 중 지은 지 30년 넘은 집 비율', kind: 'rs' },
    { id: 'vac', cat: 'vac', t: '빈집', d: '사람이 살지 않는 주택 비율', kind: 'rs' },
    { id: 'com', cat: 'com', t: '출퇴근', d: '출퇴근·통학하는 사람 중 다른 시·군·구로 다니는 비율', kind: 'rs' },
    { id: 'jacc', cat: 'jacc', t: '전세보증 사고', d: '전세금반환보증 사고 건수(주택도시보증공사 공표)', kind: 'rs' },
    { id: 'temp', cat: 'temp', t: '시장 온도', d: '거래량·오른 거래·신고가·수급으로 본 이번 주 5단계 분위기', kind: 'temp' },
    { id: 'onbid', cat: 'onbid', t: '공매 물건', d: '입찰 중·예정인 부동산 공매 공고 수(온비드)', kind: 'onbid' }
  ];
  const isLayer = id => LAYERS.some(l => l.id === id);
  const layerOf = id => LAYERS.find(l => l.id === id) || null;
  const num = s => { const m = /-?\d[\d,]*(\.\d+)?/.exec(String(s || '')); return m ? parseFloat(m[0].replace(/,/g, '')) : null; };
  let TEMPI = null;
  function tempLoad() {
    if (TEMPI) return TEMPI;
    const V = root.JDJ_TEMPV; return (TEMPI = V && V.load ? Promise.resolve(V.load()).catch(() => null) : Promise.resolve(null));
  }

  /** 시·군·구 하나 → { v(크기·순서용 숫자|null), main(큰 글자), sub, tone, nums:[{k,v,s}], asOf, src:[{t,url}], say } | null(자료 없음) */
  async function get(id, code, name) {
    const L = layerOf(id); if (!L || !/^\d{5}$/.test(String(code || ''))) return null;
    if (L.kind === 'rs') {
      const r = await RS().query({ topic: id, code, name: name || '' });
      if (!r || !r.ok) return null;
      const v = r.value, main = v.main.v;
      const n = id === 'jacc' ? num(main) : (v.cmp && v.cmp.me != null ? v.cmp.me : num(main));
      return { v: n, main, sub: id === 'jacc' ? (v.nums[1] ? '사고율 ' + v.nums[1].v : '') : (v.nums[0] && v.nums[0].s ? v.nums[0].s.split(' · ')[0] : ''), tone: n ? 'seq' : 'seq0',
        nums: v.nums, asOf: r.asOf, src: r.src || [], say: v.say };
    }
    if (L.kind === 'temp') {
      const T = TP(), I = await tempLoad(); if (!T || !I) return null;
      const r = T.region(I, code), s = T.summary(I, r); if (!s || s.l == null) return null;
      return { v: s.l + 1, main: s.t, sub: s.short, tone: 'lvl', lvl: s.l, color: s.color, nums: [{ k: '이번 주 시장 온도', v: s.t, s: s.why }], asOf: s.basis, src: [{ t: [I.src && I.src.deal && I.src.deal.nm, I.src && I.src.sd && I.src.sd.nm].filter(Boolean).join(' · ') || '국토교통부 실거래가 · 한국부동산원', url: '' }], say: s.why };
    }
    if (L.kind === 'onbid') {
      const r = await ON().get(code); if (!r) return null;
      return { v: r.n, main: `${r.n.toLocaleString('ko-KR')}건`, sub: r.n ? `매각 ${r.sale} · 임대 ${r.lease}` : '', tone: r.n ? 'seq' : 'seq0',
        nums: [{ k: '입찰 중·예정 공고', v: `${r.n.toLocaleString('ko-KR')}건`, s: r.n ? `매각 ${r.sale} · 임대 ${r.lease}` : '' }], asOf: `${String(r.at || '').slice(0, 10)} 온비드 기준`, src: [{ t: r.src, url: r.url }],
        say: ON().say(r, name || '', false) };
    }
    return null;
  }
  /** 층의 출처·기준일 한 줄(받은 값 하나로) */
  function srcLine(id, st) {
    if (!st) return '';
    const s = (st.src || []).map(x => x && x.t).filter(Boolean).join(' · ');
    return `출처: ${s || '공공 자료'}${st.asOf ? ' · ' + st.asOf : ''}. 통계 모음·AI 비서와 같은 숫자예요. 사실(통계)이지 집값이 오르거나 내린다는 뜻은 아니에요.`;
  }

  const API = { LAYERS, isLayer, layerOf, get, srcLine, num };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPST = API;
})(typeof window !== 'undefined' ? window : globalThis);
