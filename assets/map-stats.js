/* 집예보 지도 '지역 분석' 통계 층 — 통계 모음(assets/stats-catalog.js)의 시·군·구 통계 중 지도에 없던 것을 같은 지도에서 고르게 한다.
   대표 12/25 08:18 '모든 통계가 지도로도 나와야 하는데'.
   숫자는 새로 만들지 않고 다른 화면·AI 비서와 같은 함수 결과를 그대로 쓴다:
     1·2인 세대·노후 주택·빈집·출퇴근·전세보증 사고 = assets/region-stats-core.js query (AI 도구 region_stats·통계 모음 '바로 보기'와 같은 함수)
     시장 온도 = assets/temp-core.js region·summary (시장 온도 화면·지역 분석 칸과 같은 함수)
     공매 물건 = assets/onbid-view.js get (지역 분석 칸·AI 비서와 같은 함수)
     빌라·오피스텔 전세가율·수익률·상가 공실률·임대료·신축 현장·인구·매수자·급여·부동산원 지수·분양가·청약 가점 = 요약 파일 region/maplayers.json
       (tools/map-layers-build.js 가 AI 도구 run 결과 글자를 시·군·구·시·도마다 그대로 모은 것 — 지도에서 구마다 실거래 목록을 받지 않게)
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
    /* 대표 12/25 15:56 '무주택 다주택 통계는 중요한 자료' — 공개 more.json 에 값이 있을 때만 칩(chk) */
    { id: 'own', cat: 'own', t: '무주택 가구', d: '가구 중 집이 없는 가구 비율(통계청 주택소유통계) · 1채·2채 이상 가진 가구', kind: 'rs', chk: 1 },
    /* 서울 생활인구(서울 자치구만) — 공개 region/wide.json live(평일 하루) 그대로 */
    { id: 'live', cat: 'live', t: '생활인구(낮)', d: '서울 자치구에 평일 낮(9~18시) 실제로 머문 사람 수 평균(서울시·KT 통신 자료 추정)', kind: 'wide' },
    { id: 'temp', cat: 'temp', t: '시장 온도', d: '거래량·오른 거래·신고가·수급으로 본 이번 주 5단계 분위기', kind: 'temp' },
    { id: 'onbid', cat: 'onbid', t: '공매 물건', d: '입찰 중·예정인 부동산 공매 공고 수(온비드)', kind: 'onbid' },
    /* 요약 파일(region/maplayers.json — tools/map-layers-build.js 가 AI 도구 결과 글자를 시·군·구마다 모은 것) */
    { id: 'vjr', cat: 'lease_villa', t: '빌라 전세가율', d: '같은 건물 빌라 매매·전세 짝으로 본 전세가율(최근 1년)', kind: 'ml', f: 'lv', key: 'jr' },
    { id: 'vyl', cat: 'lease_villa', t: '빌라 수익률', d: '같은 건물 빌라 매매·월세 짝으로 본 단순 수익률(연, 세금·관리비 빼기 전)', kind: 'ml', f: 'lv', key: 'yl' },
    { id: 'ojr', cat: 'lease_offi', t: '오피스텔 전세가율', d: '같은 건물 오피스텔 매매·전세 짝으로 본 전세가율(최근 1년)', kind: 'ml', f: 'lo', key: 'jr' },
    { id: 'oyl', cat: 'lease_offi', t: '오피스텔 수익률', d: '같은 건물 오피스텔 매매·월세 짝으로 본 단순 수익률(연, 세금·관리비 빼기 전)', kind: 'ml', f: 'lo', key: 'yl' },
    { id: 'cvac', cat: 'commmkt', t: '상가 공실률', d: '한국부동산원 조사 상권의 빈 상가 비율(그 시·군·구 이름이 든 상권)', kind: 'ml', f: 'c', key: 'vac' },
    { id: 'crent', cat: 'commmkt', t: '상가 임대료', d: '한국부동산원 조사 상권의 ㎡당 월 임대료', kind: 'ml', f: 'c', key: 'rent' },
    { id: 'nb', cat: 'supply', t: '신축 현장', d: '건축 허가·착공·준공 직후 기록으로 찾은 신축 현장 수(분양 여부는 알 수 없음)', kind: 'ml', f: 'nb' },
    { id: 'pop', cat: 'pop', t: '인구 이동', d: '30~40대 인구 변화·최근 1년 순이동(전입 − 전출)', kind: 'ml', f: 'pop' },
    { id: 'buyer', cat: 'buyer', t: '아파트 매수자', d: '아파트를 산 사람 중 다른 시·군·구에 사는 사람 비중', kind: 'ml', f: 'buyer' },
    { id: 'inc', cat: 'inc', t: '근로자 급여', d: '근로자 1인당 평균 급여(연말정산, 사는 곳 기준)', kind: 'ml', f: 'inc' },
    { id: 'rix', cat: 'rix', t: '부동산원 전세지수', d: '한국부동산원 아파트 전세가격지수 1년 변화(매매지수는 가격 변화 층)', kind: 'ml', f: 'rix', pick: /^전세가격지수/ },
    /* 시·도 단위 통계 — 구 동그라미 대신 시·도 하나에 하나(오해 방지) */
    { id: 'bp', cat: 'bp', t: '평균 분양가', d: '민간아파트 ㎡당 평균 분양가(시·도 단위, 주택도시보증공사)', kind: 'ml', f: 'bp', unit: 'sido' },
    { id: 'cy', cat: 'cyscore', t: '청약 당첨 가점', d: '최근 청약 단지별 최저 당첨 가점의 가운데 값(시·도 단위)', kind: 'ml', f: 'cy', unit: 'sido' }
  ];
  const isLayer = id => LAYERS.some(l => l.id === id);
  /* 요약 파일: 공개 data(region/maplayers.json)를 먼저, 없으면 사이트에 둔 같은 모양 사본(assets/map-layers.json — 만든 날짜를 그대로 보여 줌) */
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  let MLF = u => (typeof fetch === 'function' ? fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null) : Promise.resolve(null)), MLP = null;
  function setFetch(f) { MLF = f; MLP = null; WDP = null; }
  function mlLoad() {
    return MLP || (MLP = Promise.resolve(MLF(JB.DATA + 'data/region/maplayers.json')).then(d => d && d.g ? d : Promise.resolve(MLF(JB.SITE + 'assets/map-layers.json')).then(x => x && x.g ? Object.assign(x, { copy: true }) : null)).catch(() => null));
  }
  /** 이 층이 요약 파일에 들어 있는지(파일을 받은 뒤 — 지도 칩을 보일지) */
  let WDP = null;
  const wideLoad = () => WDP || (WDP = Promise.resolve(MLF(JB.DATA + 'data/region/wide.json')).catch(() => null));
  async function has(id) { const L = layerOf(id); if (!L) return false;
    if (L.kind === 'wide') { const W = await wideLoad(); return !!(W && W.live && W.live.weekday && W.live.weekday.gu && Object.keys(W.live.weekday.gu).length); }
    if (L.kind === 'rs' && L.chk) { const M = RS() && RS().load ? await RS().load() : null; return !!(M && M.gu && Object.keys(M.gu).some(k => M.gu[k] && M.gu[k][id])); }
    if (L.kind !== 'ml') return true; const D = await mlLoad(); if (!D) return false;
    const pool = L.unit === 'sido' ? D.sd : D.g; return Object.keys(pool || {}).some(k => { const x = pool[k][L.f]; return x && (!L.key || x[L.key]); }); }
  const layerOf = id => LAYERS.find(l => l.id === id) || null;
  const num = s => { const m = /-?\d[\d,]*(\.\d+)?/.exec(String(s || '')); return m ? parseFloat(m[0].replace(/,/g, '')) : null; };
  let TEMPI = null;
  function tempLoad() {
    if (TEMPI) return TEMPI;
    const V = root.JDJ_TEMPV; return (TEMPI = V && V.load ? Promise.resolve(V.load()).catch(() => null) : Promise.resolve(null));
  }

  /** 시·군·구 하나 → { v(크기·순서용 숫자|null), main(큰 글자), sub, tone, nums:[{k,v,s}], asOf, src:[{t,url}], say } | null(자료 없음) */
  async function get(id, code, name) {
    const L = layerOf(id); if (!L || !(L.unit === 'sido' ? /^s\d\d$/ : /^\d{5}$/).test(String(code || ''))) return null;   // 시·도 단위 층은 시·도 코드(sNN)만
    if (L.kind === 'rs') {
      const r = await RS().query({ topic: id, code, name: name || '' });
      if (!r || !r.ok) return null;
      const v = r.value, main = v.main.v;
      const n = id === 'jacc' ? num(main) : (v.cmp && v.cmp.me != null ? v.cmp.me : num(main));
      return { v: n, main, sub: id === 'jacc' ? (v.nums[1] ? '사고율 ' + v.nums[1].v : '') : (v.nums[0] && v.nums[0].s ? v.nums[0].s.split(' · ')[0] : ''), tone: n ? 'seq' : 'seq0',
        nums: v.nums, asOf: r.asOf, src: r.src || [], say: v.say };
    }
    if (L.kind === 'wide') {
      const W = await wideLoad(), lv = W && W.live; if (!lv || !lv.weekday || !lv.weekday.gu) return null;
      const g = lv.weekday.gu[code]; if (!Array.isArray(g) || g[1] == null) return null;
      const e = lv.weekend && lv.weekend.gu && lv.weekend.gu[code], n0 = x => Math.round(x).toLocaleString('ko-KR') + '명';
      const S = (W.src || {}).live || {}, day = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? `${m[1]}년 ${+m[2]}월 ${+m[3]}일` : ''; };
      const nums = [{ k: '평일 낮(9~18시) 평균', v: n0(g[1]), s: day(lv.weekday.date) }, { k: '평일 밤(0~6시) 평균', v: n0(g[2]), s: '' }, { k: '평일 하루 평균', v: n0(g[0]), s: `가장 많은 때 ${g[3]}시 ${n0(g[4])}` }]
        .concat(Array.isArray(e) ? [{ k: '주말 낮 평균', v: n0(e[1]), s: day(lv.weekend.date) }] : []);
      const asOf = [lv.weekday.date ? `${day(lv.weekday.date)}(평일)` : '', Array.isArray(e) && lv.weekend.date ? `${day(lv.weekend.date)}(주말)` : ''].filter(Boolean).join(' · ') + ' 하루 기준';
      return { v: g[1], main: n0(g[1]), sub: '평일 낮', tone: 'seq', nums, asOf, src: [{ t: S.nm || '서울시 행정동 단위 생활인구(내국인)', url: S.url || '' }],
        say: `평일 낮에는 평균 ${n0(g[1])}, 밤에는 ${n0(g[2])}이 머물렀어요(통신 자료로 추정한 값).` };
    }
    if (L.kind === 'temp') {
      const T = TP(), I = await tempLoad(); if (!T || !I) return null;
      const r = T.region(I, code), s = T.summary(I, r); if (!s || s.l == null) return null;
      return { v: s.l + 1, main: s.t, sub: s.short, tone: 'lvl', lvl: s.l, color: s.color, nums: [{ k: '이번 주 시장 온도', v: s.t, s: s.why }], asOf: s.basis, src: [{ t: [I.src && I.src.deal && I.src.deal.nm, I.src && I.src.sd && I.src.sd.nm].filter(Boolean).join(' · ') || '국토교통부 실거래가 · 한국부동산원', url: '' }], say: s.why };
    }
    if (L.kind === 'ml') {
      const D = await mlLoad(); if (!D) return null;
      const x = ((L.unit === 'sido' ? D.sd : D.g) || {})[code], y = x && x[L.f]; if (!y) return null;
      const asOf = (D.asOf && D.asOf[L.f]) || '', src = [{ t: (D.src && D.src[L.f]) || '', url: '' }];
      const made = `집예보 계산 ${String(D.at || '').replace(/-/g, '.')}${D.copy ? '(사이트 사본)' : ''}`;
      const out = (main, sub, nums, extraAs) => ({ v: num(main), main, sub, tone: num(main) ? 'seq' : 'seq0', nums, asOf: [extraAs || asOf, made].filter(Boolean).join(' · '), src, say: '' });
      if (L.f === 'lv' || L.f === 'lo') { const v = y[L.key]; if (!v) return null; const other = y[L.key === 'jr' ? 'yl' : 'jr'], kind = L.f === 'lv' ? '빌라' : '오피스텔';
        return out(v[0], v[1], [{ k: L.t, v: v[0], s: v[1] }].concat(other ? [{ k: kind + (L.key === 'jr' ? ' 단순 수익률' : ' 전세가율'), v: other[0], s: other[1] }] : []), `최근 ${y.per}${/\)$/.test(y.per) ? '' : ')'} 국토교통부 실거래`); }
      if (L.f === 'c') { const v = y[L.key]; if (!v) return null; const other = y[L.key === 'vac' ? 'rent' : 'vac'];
        return out(v[1], `${v[0]} · ${v[3]}`, [{ k: `${y.area} ${v[0]} ${L.key === 'vac' ? '공실률' : '임대료'}`, v: v[1], s: v[3] }].concat(other ? [{ k: `${other[0]} ${L.key === 'vac' ? '임대료' : '공실률'}`, v: other[1], s: other[3] }] : []), `${v[3]} 조사`); }
      if (L.f === 'nb') return out(`${y.n.toLocaleString('ko-KR')}곳`, '', [{ k: '신축 현장', v: `${y.n.toLocaleString('ko-KR')}곳`, s: (y.by || []).join(' · ') }].concat((y.by || []).map(b => ({ k: b.split(' ')[0], v: b.replace(/^\S+\s*/, ''), s: '' }))));
      if (L.f === 'cy') return out(y.mid, '최저 가점 가운데', [{ k: '단지별 최저 당첨 가점의 가운데 값', v: y.mid, s: '' }], '');
      const lab = a => typeof a[0] === 'number' ? String((D.k || [])[a[0]] || '').split('{g}').join(name || '') : a[0];   // 이름표 번호(파일을 작게) → 글
      const rows = y.map(a => [lab(a), a[1], a[2]]);
      const n = (L.pick && rows.find(z => L.pick.test(z[0]))) || rows[0]; if (!n) return null;
      return Object.assign(out(n[1], n[2] || '', rows.map(a => ({ k: a[0], v: a[1], s: a[2] || '' }))), L.f === 'rix' || L.f === 'pop' ? { tone: 'seq' } : {});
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

  const API = { LAYERS, isLayer, layerOf, get, has, srcLine, num, setFetch, mlLoad };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_MAPST = API;
})(typeof window !== 'undefined' ? window : globalThis);
