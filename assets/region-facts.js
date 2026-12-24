/* 시·군·구 사실값(공개 index.json sgg[구].r.pp·mk) → 쉬운 말 줄 — 대표 12/25 08:12 '보유 통계 중 반영 안 된 것 모두 반영'.
   pp(인구: 통계청 국내인구이동·행정안전부 주민등록인구, 엔진 kosis_demo 요약)는 유료 단지 리포트(danji-report-core '5. 지역 인구·수요')에만,
   mk(매수자: 한국부동산원 아파트매매 거래현황 매입자거주지별·연령대별 / 근로소득: 국세청 근로소득 연말정산 시군구 주소지, 엔진 evidence.market_facts)는
   어디에도 쓰이지 않았음. AI 도구 region_stats(topic pop·buyer·inc)가 이 함수로 돌려줌 — 인구 줄은 단지 리포트와 같은 문구(시험으로 대조).
   값은 자료 그대로(새 계산 없음). '오른다·내린다' 판단 없음. window.JDJ_RFACTS, node require. 시험: node tools/region-facts-test.js */
(function (root) {
  'use strict';
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : ''; };
  const n0 = v => Math.round(+v).toLocaleString('ko-KR');
  const sg = (IX, code) => (IX && IX.sgg && IX.sgg[code]) || null;
  const rk = (o, sd) => o && o.rk && o.of ? `${sd || '시·도'} ${o.of}곳 중 ${o.rk}위` : '';
  const SRC = {
    pop: [{ t: '통계청 국내인구이동통계(시군구별 이동자수) · 행정안전부 주민등록인구(시군구 5세별)', url: 'https://kosis.kr/' }],
    buyer: [{ t: '한국부동산원 아파트매매 거래현황(매입자거주지별·매입자 연령대별)', url: 'https://www.reb.or.kr/r-one/' }],
    inc: [{ t: '국세청 근로소득 연말정산 신고현황(시군구 주소지, KOSIS)', url: 'https://kosis.kr/statHtml/statHtml.do?orgId=133&tblId=DT_133001N_4215' }]
  };
  /** 인구 줄 [[이름, 값]] — danji-report-core 의 '5. 지역 인구·수요' 줄과 같은 문구 */
  function popLines(pp) {
    const v = k => pp && pp[k] && pp[k].v != null ? pp[k] : null, out = [];
    const a = v('a3049'), b = v('a65'), c = v('nm'), d = v('nm3049');
    if (a) out.push(['30~40대 인구', `${+a.n ? (+a.n).toLocaleString('ko-KR') + '명 · ' : ''}${ymKo(a.y0)}~${ymKo(a.ym)} ${+a.v > 0 ? '+' : ''}${+a.v}%`]);
    if (b) out.push(['65세 이상 비중', `${+b.v}% · ${ymKo(b.ym)}`]);
    if (c) out.push(['최근 1년 순이동(전입-전출)', `${Math.round(+c.v) > 0 ? '+' : ''}${Math.round(+c.v).toLocaleString('ko-KR')}명 · ${ymKo(c.ym)}까지`]);
    if (d) out.push(['그중 30~40대', `${Math.round(+d.v) > 0 ? '+' : ''}${Math.round(+d.v).toLocaleString('ko-KR')}명`]);
    return out;
  }
  /** topic: 'pop' | 'buyer' | 'inc', code 시·군·구, IX = index.json → 도구 결과 모양 | { ok:false } */
  function query(topic, code, IX) {
    const g = sg(IX, code); if (!g) return { ok: false, why: 'need', need: ['region'] };
    const r = g.r || {}, gn = g.name || code, sd = (((IX && IX.sido) || []).find(s => s.name === g.sido) || {}).short || '';
    const nums = [], rows = [], basis = [];
    if (topic === 'pop') {
      const L = popLines(r.pp); if (!L.length) return { ok: false, why: 'nodata', value: { note: `${gn} 인구 이동 통계가 집예보 자료에 없어요` } };
      L.forEach(x => rows.push(x));
      const pp = r.pp || {};
      if (pp.a3049 && pp.a3049.v != null) nums.push({ k: `${gn} 30~40대 인구 변화(${ymKo(pp.a3049.y0)}~${ymKo(pp.a3049.ym)})`, v: `${+pp.a3049.v > 0 ? '+' : ''}${+pp.a3049.v}%`, s: rk(pp.a3049, sd) ? `${rk(pp.a3049, sd)}(1위 = 가장 많이 늘어난 곳)` : '' });
      if (pp.nm && pp.nm.v != null) nums.push({ k: `최근 1년 순이동(전입-전출, ${ymKo(pp.nm.ym)}까지)`, v: `${Math.round(+pp.nm.v) > 0 ? '+' : ''}${n0(pp.nm.v)}명`, s: rk(pp.nm, sd) ? `${rk(pp.nm, sd)}(1위 = 가장 많이 들어온 곳)` : '' });
      basis.push(`${gn} 전체(시·군·구 단위) 통계예요 — 특정 단지 주민 통계가 아니에요. 순이동 = 그 기간 전입한 사람 − 전출한 사람.`);
      const asOf = [pp.a3049 && pp.a3049.ym ? `인구 ${ymKo(pp.a3049.ym)}` : '', pp.a65 && pp.a65.ym && !(pp.a3049 && pp.a3049.ym === pp.a65.ym) ? `65세 이상 ${ymKo(pp.a65.ym)}` : '', pp.nm && pp.nm.ym ? `순이동 ${ymKo(pp.nm.ym)}까지` : ''].filter(Boolean).join(' · ');
      return { ok: true, value: { head: `${gn} 인구·이동(시·군·구 단위)`, nums, rows, area: gn }, basis, asOf, src: SRC.pop };
    }
    if (topic === 'buyer') {
      const M = r.mk || {}, ob = M.ob, os = M.os, y = M.y30;
      if (!ob && !os && !y) return { ok: false, why: 'nodata', value: { note: `${gn} 아파트 매수자 통계가 집예보 자료에 없어요(6개월 매매가 적은 곳은 비중을 계산하지 않아요)` } };
      const per = o => o && o.y0 && o.ym ? `${ymKo(o.y0)}~${ymKo(o.ym)}` : '';
      if (ob) nums.push({ k: `다른 시·군·구에 사는 사람이 산 비중(${per(ob)})`, v: `${+ob.v}%`, s: [ob.n ? `매매 ${n0(ob.n)}건 중` : '', rk(ob, sd)].filter(Boolean).join(' · ') });
      if (os) nums.push({ k: `다른 시·도에 사는 사람이 산 비중(${per(os)})`, v: `${+os.v}%`, s: rk(os, sd) });
      if (y) nums.push({ k: `20~30대가 산 비중(${per(y)})`, v: `${+y.v}%`, s: [y.n ? `매매 ${n0(y.n)}건 중` : '', rk(y, sd)].filter(Boolean).join(' · ') });
      basis.push('순위 1위 = 비중이 가장 높은 곳이에요. 6개월 매매가 30건보다 적은 곳은 비중을 계산하지 않아요(엔진 market.py 기준).');
      return { ok: true, value: { head: `${gn} 아파트를 산 사람(사는 곳·나이)`, nums, rows, area: gn }, basis, asOf: (ob || os || y).ym ? `${ymKo((ob || os || y).ym)}까지 6개월` : '', src: SRC.buyer };
    }
    if (topic === 'inc') {
      const I = (r.mk || {}).inc; if (!I || I.v == null) return { ok: false, why: 'nodata', value: { note: `${gn} 근로소득 통계가 집예보 자료에 없어요` } };
      nums.push({ k: `${gn} 근로자 1인당 평균 급여(${I.yr || ''}년 귀속)`, v: `${n0(I.v)}만 원`, s: rk(I, sd) ? `${rk(I, sd)}(1위 = 가장 높음)` : '' });
      basis.push(`${gn} 근로자 1인당 평균 급여 ${n0(I.v)}만 원(${I.yr}년 귀속 연말정산, 사는 곳 기준) — 가구 소득이 아니라 근로자 한 사람 기준이에요`);
      return { ok: true, value: { head: `${gn} 근로자 1인당 평균 급여`, nums, rows, area: gn }, basis, asOf: I.yr ? `${I.yr}년 귀속` : '', src: SRC.inc };
    }
    return { ok: false, why: 'nomatch' };
  }
  const API = { popLines, query, SRC };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_RFACTS = API;
})(typeof window !== 'undefined' ? window : globalThis);
