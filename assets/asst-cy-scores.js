/* 내 비서 도구 cy_scores — 지역 최근 청약 당첨 가점(최저~최고) 단지별 예시
   대표 12/17 13:22: "서울에서 청약 당첨되려면 몇 점?"에 '고정 기준은 없어요'로만 답함 · "고양시 최근 청약 완료 아파트 청약 점수"에 '자료에서 찾지 못했어요'
   → 집예보가 이미 모아 둔 청약홈 공식 결과(data/chungyak/scores/sN.json — 주택형별 해당지역 당첨 가점 최저·평균·최고·경쟁률)로
     지역 안 최근 단지를 예로 들어 최저 몇 점~최고 몇 점인지 보여 주고, 내 가점 계산·당첨 가능성 확인으로 이어 가요.
   행: [0 시·군·구, 1 단지, 2 공고 월 YYYYMM, 3 전용㎡, 4 면적대(0 60㎡ 이하·1 60~85·2 85 초과), 5 h 해당지역·e 기타, 6 최저, 7 평균, 8 최고, 9 경쟁률, 10 공고번호, 11 모집공고일 YYYYMMDD, 12 당첨발표일 YYYYMMDD, 13 원본 주택형, 14 1순위 접수 기간 시작일(확인 시)]
   예측 아님: 지난 결과예요. 특별공급은 가점이 아니라 자격·추첨 — 숫자로 섞지 않아요. */
(function (root) {
  'use strict';
  const SIDO_RX = [[/서울/, '서울특별시'], [/부산/, '부산광역시'], [/대구/, '대구광역시'], [/인천/, '인천광역시'], [/(광주|전남|전라남)/, '전남광주통합특별시'], [/대전/, '대전광역시'], [/울산/, '울산광역시'], [/세종/, '세종특별자치시'],
    [/경기/, '경기도'], [/강원/, '강원특별자치도'], [/(충북|충청북)/, '충청북도'], [/(충남|충청남)/, '충청남도'], [/(전북|전라북)/, '전북특별자치도'], [/(경북|경상북)/, '경상북도'], [/(경남|경상남)/, '경상남도'], [/제주/, '제주특별자치도']];
  const BAND = { 0: '60㎡ 이하', 1: '60~85㎡', 2: '85㎡ 초과' };
  const ymNum = s => { s = String(s || ''); return +s.slice(0, 4) * 12 + (+s.slice(4, 6) - 1); };
  const ymKo = s => { s = String(s || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s; };
  const med = a => { const v = a.slice().sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : null; };
  const r1 = v => Math.round(v * 10) / 10;
  const day = x => /^\d{8}$/.test(String(x || '')) ? String(x).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3') : '';
  const typeName = r => { const m = /^(\d+(?:\.\d+)?)(.*)$/.exec(String(r[13] || '')); return m ? `전용 ${+m[1]}㎡${m[2] ? ' ' + m[2] + '형' : ''}` : `전용 ${r[3]}㎡(세부형 미확인)`; };
  const scoreType = r => ({ type: typeName(r), area: r[3], lo: +r[6], hi: +r[8] || +r[6], avg: +r[7] || null, rate: +r[9] > 0 ? +r[9] : null });
  const typeText = t => `${t.type}${t.rate != null ? ' · ' + t.rate + ':1' : ' · 경쟁률 미확인'}`;

  /** 지역 글 → { sido, local(시·군·구 일부 — 행 0번과 비교), label } */
  function placeOf(region, ix) {
    const t = String(region || '').replace(/\s+/g, ' ').trim(); if (!t) return null;
    let sido = (SIDO_RX.find(x => x[0].test(t)) || [])[1] || '';
    const local = t.split(' ').filter(w => /^[가-힣]{1,6}(시|군|구)$/.test(w) && !/^(서울|부산|대구|인천|광주|대전|울산|세종)(특별|광역|특별자치)?시$/.test(w)).join(' ');
    if (!sido && local && ix && ix.sgg) {   // '고양시'·'강남구'만 말했을 때 시·군·구 목록으로 시·도
      const hit = Object.values(ix.sgg).find(s => s && s.name && (s.name === local || s.name.indexOf(local) === 0 || s.name.split(' ').indexOf(local) >= 0));
      if (hit) sido = hit.sido;
    }
    if (!sido) return null;
    return { sido, local, label: local ? local : sido };
  }

  async function run(a, E) {
    a = a || {}; E = E || {};
    const load = p => Promise.resolve(E.loadAux ? E.loadAux(p) : null).catch(() => null);
    const ix = await load('chungyak/index');
    const list = ix && ix.scores && Array.isArray(ix.scores.sido) ? ix.scores.sido : null;
    if (!list) return { ok: false, why: 'nodata' };
    const gix = E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null);
    const pl = placeOf(a.region || '서울', gix);
    if (!pl) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 시·군·구)의 청약 당첨 가점을 볼까요?' } };
    const f = (list.find(s => s.n === pl.sido) || {}).f;
    if (!f) return { ok: false, why: 'nodata', value: { head: `${pl.sido} 당첨 가점 자료가 아직 없어요` } };
    const doc = await load('chungyak/scores/' + f);
    const rows0 = doc && Array.isArray(doc.rows) ? doc.rows : null;
    if (!rows0) return { ok: false, why: 'nodata' };
    const band = a.band != null && a.band !== '' && BAND[a.band] ? +a.band : null;
    const nameQ = String(a.danji || '').replace(/\s/g, '');
    const inPlace = r => !pl.local || pl.local.split(' ').every(w => String(r[0]).indexOf(w.replace(/(시|군|구)$/, '')) >= 0);
    const base = rows0.filter(r => r && r[5] === 'h' && +r[6] > 0 && inPlace(r) && (band == null || +r[4] === band) && (!nameQ || String(r[1]).replace(/\s/g, '').indexOf(nameQ) >= 0));
    if (!base.length) return { ok: false, why: 'nomatch', value: { head: `${pl.label}${band != null ? ' ' + BAND[band] : ''}에서 공개된 당첨 가점 결과를 찾지 못했어요(${ymKo(ix.scores.from)}~${ymKo(ix.scores.to)})`, next: '시·도 전체나 다른 면적대로 다시 볼 수 있어요.' } };
    const last = Math.max(...base.map(r => ymNum(r[2])));
    /* 기간: 말한 개월 > 최근 12개월(단지 3곳 미만이면 24·36개월로 넓힘) */
    let months = Math.min(36, Math.max(3, +a.months || 12)), rows = [];
    for (const m of [months, 24, 36]) { if (m < months) continue; rows = base.filter(r => last - ymNum(r[2]) < m); months = m; if (new Set(rows.map(r => r[10])).size >= 3 || a.months) break; }
    /* 단지(공고번호)별로 묶기 */
    const G = new Map();
    rows.forEach(r => { const k = r[10] || r[1]; let g = G.get(k); if (!g) G.set(k, g = { gu: r[0], name: r[1], ym: String(r[2]), no: r[10] || '', lo: 99, hi: 0, av: [], ar: new Set(), rt: [], rows: 0, pb: '', pw: '', r1: '', scores: [] });
      g.lo = Math.min(g.lo, +r[6]); g.hi = Math.max(g.hi, +r[8] || +r[6]); if (+r[7] > 0) g.av.push(+r[7]); g.ar.add(Math.round(+r[3])); if (+r[9] > 0) g.rt.push(+r[9]); g.rows++; g.pb = g.pb || day(r[11]); g.pw = g.pw || day(r[12]); g.r1 = g.r1 || day(r[14]); g.scores.push(scoreType(r)); });
    const cx = [...G.values()].map(g => ({ gu: g.gu, name: g.name, ym: g.ym, no: g.no, lo: g.lo, hi: g.hi, avg: g.av.length ? r1(g.av.reduce((x, y) => x + y, 0) / g.av.length) : null, areas: [...g.ar].sort((x, y) => x - y), rate: g.rt.length ? r1(Math.max(...g.rt)) : null, types: g.rows, pb: g.pb, pw: g.pw, r1: g.r1, lowTypes: g.scores.filter(t => t.lo === g.lo), highTypes: g.scores.filter(t => t.hi === g.hi) }));
    const los = cx.map(c => c.lo), lowC = cx.slice().sort((x, y) => x.lo - y.lo)[0], highC = cx.slice().sort((x, y) => y.hi - x.hi)[0];
    const mLo = med(los);
    // 일반 커트라인 질문은 최저가점 낮은 순. 최근/최고점은 명시적으로 선택할 때만.
    const sort = ['recent','high','low'].includes(a.sort) ? a.sort : 'low';
    const byRecent = (x,y) => (y.pb || y.ym).localeCompare(x.pb || x.ym) || x.no.localeCompare(y.no);
    const ranked = cx.slice().sort(sort === 'recent' ? byRecent : sort === 'high' ? (x,y) => y.hi-x.hi || byRecent(x,y) : (x,y) => x.lo-y.lo || byRecent(x,y));
    const pick = ranked.slice(0, 6);
    const sortLabel = sort === 'recent' ? '최근 모집공고일 순' : sort === 'high' ? '최고 당첨 가점 높은 순' : '최저 당첨 가점 낮은 순';
    const highRank = sort === 'high', point = c => highRank ? c.hi : c.lo, matched = c => highRank ? c.highTypes : c.lowTypes;
    const scoreLabel = highRank ? '최고 당첨 가점' : '최저 당첨 가점';
    const detail = c => ({ name: c.name, gu: c.gu, ym: c.ym, pb: c.pb || null, pw: c.pw || null, r1: c.r1 || null, lo: c.lo, hi: c.hi, types: c.lowTypes, highestTypes: c.highTypes });
    const from = ymKo(String(Math.floor((last - months + 1) / 12)) + String((last - months + 1) % 12 + 1).padStart(2, '0')), to = ymKo(String(Math.floor(last / 12)) + String(last % 12 + 1).padStart(2, '0'));
    const where = `${pl.label}${band != null ? ' ' + BAND[band] : ''}`;
    const sd2 = pl.sido.replace(/(특별시|광역시|특별자치시|특별자치도|통합특별시|도)$/, '').slice(0, 2);
    return { ok: true, value: {
        head: `${where} 최근 ${months}개월(${from}~${to}) 청약 ${cx.length}개 단지 — 해당지역 당첨 가점 최저 ${lowC.lo}점(${lowC.name}) ~ 최고 ${highC.hi}점(${highC.name}), 단지별 최저 가점의 가운데 값 ${mLo}점. ${scoreLabel} 사례: ${sort === 'high' ? highC.name : lowC.name}, 공고 ${(sort === 'high' ? highC : lowC).pb || ymKo((sort === 'high' ? highC : lowC).ym)}, 당첨자 발표 ${(sort === 'high' ? highC : lowC).pw || '일자 미확인'}, ${matched(sort === 'high' ? highC : lowC).map(typeText).join(' / ')}`,
        rows: pick.map((c,i) => `${i+1}. ${c.gu} ${c.name} (${c.pb || ymKo(c.ym)} 공고, 발표 ${c.pw || '일자 미확인'}) — ${scoreLabel} ${point(c)}점 · 해당 주택형 ${matched(c).map(typeText).join(' / ')}`),
        items: pick, n: cx.length, low: detail(lowC), high: detail(highC), median_low: mLo, months, sort, sortLabel,
        notes: ['해당지역 1순위 일반공급(가점제) 당첨자의 공식 결과예요. 추첨제·특별공급 당첨자는 가점과 관계없어 이 범위에 들어가지 않아요.',
          '지난 결과라 앞으로의 당첨선을 보장하지 않아요 — 같은 지역도 단지 위치·분양가·면적·경쟁률에 따라 크게 달라져요.'] },
      basis: [`${where} 해당지역 당첨 가점(청약홈 공식 결과) ${from}~${to}`],
      asOf: [`${to}까지 청약홈 공개 당첨 결과(집예보 집계)`],
      src: [{ t: '청약홈 청약접수 경쟁률·당첨가점(한국부동산원)', url: 'https://www.applyhome.co.kr/' }],
      links: [{ t: '내 청약 가점 계산·당첨 가능성 보기', href: 'chungyak/?sido=' + encodeURIComponent(sd2) }],
      tbl: { cap: `${where} ${sortLabel}(${pick.length}곳 · 전체 ${cx.length}곳, 해당지역 일반공급 가점제)`, head: ['단지', '모집공고', '당첨자 발표', scoreLabel, '해당 주택형·경쟁률'],
        rows: pick.map((c,i) => [`${i+1}. ${c.gu} ${c.name}`, c.pb || ymKo(c.ym), c.pw || '일자 미확인', `${point(c)}점`, matched(c).map(typeText).join(' / ')]),
        hrefs: pick.map(() => 'chungyak/?sido=' + encodeURIComponent(sd2)) },
      quick: [['~내 청약 가점을 계산해 줘', '청약 가점 계산하기'], ['~내 가점으로 당첨 가능성이 있는 단지를 찾아 줘', '청약 당첨 가능성 확인하기'], [`~지금 접수 중이거나 곧 접수하는 ${pl.label} 청약 알려 줘`, '지금 넣을 수 있는 청약'], ['~특별공급 자격(신혼부부·생애최초·다자녀) 알려 줘', '특별공급 자격 알아보기']] };
  }

  const API = { run, placeOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_CYSCORES = API;
})(typeof window !== 'undefined' ? window : globalThis);
