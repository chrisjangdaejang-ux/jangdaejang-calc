/* 조정대상지역 판정 (세금 화면용 이름 → 코드 연결)
   ─────────────────────────────────────────────
   지정·해제 날짜는 이 파일에 두지 않는다. 집예보 전체가 함께 쓰는 날짜별 규제지역 표
   assets/reg-zones.js(JDJ_REG — 국토교통부 공고 제2023-2호·제2025-1223호·제2026-882호 등 출처 포함)를 읽어 판정한다.
   이 파일보다 assets/reg-zones.js 를 먼저 불러와야 한다.
   주의:
   - 세금 판정에 쓰는 2017.08.03 이후 기간만 본다. 1세대1주택 2년 거주 요건은 2017.8.3 이후
     조정대상지역에서 취득한 주택부터 적용되고(소득세법 시행령 제154조 제1항, 대통령령 제28293호 부칙),
     다주택 중과는 2018.4.1 이후 양도분부터라서 그 전 지정일은 계산에 영향이 없다.
   - 'ask' = 그 기간엔 구·시 안의 일부(광교지구, 동탄2택지개발지구, 처인구 일부 읍·면 제외 등)만 지정이었거나
     국토교통부 원문으로 확인 못 한 기간(assets/reg-zones.js 전국 이력표 H 의 v:'nts' 줄) → 화면에서 이용자에게 이유와 함께 확인을 받는다.
   - 2026-12-05: 서울·경기 밖(부산·대구·인천·대전·울산·세종·광주·지방 시) 2017.8.3~2023.1.4 지정·해제 이력을 reg-zones.js 전국 이력표로 판정
     (코드나 이름이 하나뿐인 시·군·구 — '부산 해운대구 2021년 취득' 등). 대표 기본값 12/5 12:09: 공식 고시로 확인된 것만, 불확실하면 되묻기. */
(function (root) {
  const R = root.JDJ_REG || (typeof require === 'function' ? require('../assets/reg-zones.js') : null);
  const OPEN = R.OPEN;
  const SIDO = ['서울', '경기', '인천', '그 밖의 지역'];
  /* 이름 → 코드, 시·도별 기간 목록(예전 AREAS 모양 그대로: [{from, to, partial}]) */
  const CODE = {}, AREAS = { '서울': {}, '경기': {} };
  Object.keys(R.NAMES).forEach(c => {
    const [sd, gu] = R.NAMES[c], ps = R.periods(c, 'adj');
    CODE[sd + '|' + gu] = c;
    if (ps.length) AREAS[sd][gu] = ps.map(r => ({ from: r.f, to: r.e || null, partial: r.k !== 'all' || undefined }));
  });
  const OTHER_UNTIL = R.OTHER_UNTIL; // 표에 없는 지역: 이 날까지는 지정됐을 수 있음(직접 확인)

  /* 서울·경기 밖(부산·대구·세종·지방 시 등) 이름 → 코드: 전국 이력표(R.H.names)에서 이름이 하나뿐인 것만('해운대구'·'부산 해운대구'·'청주시 흥덕구') */
  const HN = {}, HN2 = {};
  if (R.H) Object.keys(R.H.names).forEach(c => { const [sd, nm] = R.H.names[c]; if (/옛/.test(nm)) return; const k2 = sd + ' ' + nm; HN2[k2] = c; HN[nm] = HN[nm] === undefined ? c : null; });
  function codeByName(sido, gu) {
    gu = String(gu || '').trim(); if (!gu) return null;
    if (CODE[sido + '|' + gu]) return CODE[sido + '|' + gu];
    if (HN2[gu]) return HN2[gu];
    const sd = String(sido || '').slice(0, 2);
    if (HN2[sd + ' ' + gu]) return HN2[sd + ' ' + gu];
    return HN[gu] || null;
  }
  /** 판정: true / false / 'ask'(이용자 확인 필요)
      o: { code: 시·군·구 코드(있으면 이름보다 먼저), dong: 법정동·읍·면(있으면 '일부 지역' 지정도 판정) } — 코드가 있으면 전국 이력표(부산·대구·지방 2017.8.3~2023.1.4)까지 봐요 */
  function isAdjusted(sido, gu, date, o) {
    o = o || {};
    if (!date) return 'ask';
    if (date < OPEN) return false;
    const c = o.code && /^\d{5}$/.test(String(o.code)) ? String(o.code) : codeByName(sido, gu);
    if (!c) return date <= OTHER_UNTIL ? 'ask' : false;
    return R.at(c, 'adj', date, o.dong ? { dong: o.dong } : undefined);
  }
  /** 판정 + 쉬운 말 이유 한 줄 + 출처 { v, why, src } — 되물을 때 '왜 묻는지'에 써요 */
  function info(sido, gu, date, o) {
    o = o || {};
    const c = o.code && /^\d{5}$/.test(String(o.code)) ? String(o.code) : codeByName(sido, gu);
    if (!date) return { v: 'ask', why: '산 날(잔금일)을 알아야 그때 조정대상지역이었는지 알 수 있어요', src: null };
    if (date < OPEN) return { v: false, why: '2017년 8월 3일 전에 산 집은 조정대상지역 거주 요건이 없어요', src: null };
    if (!c) return { v: date <= OTHER_UNTIL ? 'ask' : false, why: `${gu || '이 지역'}의 그때 조정대상지역 여부를 지역 이름만으로는 찾지 못했어요`, src: null };
    return R.adjInfo ? R.adjInfo(c, date, o.dong ? { dong: o.dong } : undefined) : { v: R.at(c, 'adj', date), why: '', src: null };
  }
  function guList(sido) {
    const ko = (a, b) => a.localeCompare(b, 'ko');   // 고르기 목록은 가나다순, '그 밖의 시·군'은 맨 끝
    if (sido === '경기') return Object.keys(AREAS['경기']).sort(ko).concat(['그 밖의 시·군']);
    if (AREAS[sido]) return Object.keys(AREAS[sido]).sort(ko);
    return [];
  }
  const cur = R.listAt('adj', R.today()).map(c => R.NAMES[c]);
  const META = {
    checked: R.CHECKED,
    current: cur.filter(n => n[0] === '서울').length === 25 ? '서울 25개 구 전역, 경기 ' + cur.filter(n => n[0] === '경기').map(n => n[1]).join('·') : cur.map(n => n.join(' ')).join(', '),
    sources: ['국토교통부공고 제2023-2호(2023.1.5)', '국토교통부공고 제2025-1223호(2025.10.16)', '국토교통부공고 제2026-882호(2026.7.1)'],
    basis: R.basis()
  };
  const API = { AREAS, SIDO, isAdjusted, info, guList, META, OPEN, codeOf: (sido, gu) => CODE[sido + '|' + gu] || null, codeByName };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_ADJ = API;
})(typeof self !== 'undefined' ? self : this);
