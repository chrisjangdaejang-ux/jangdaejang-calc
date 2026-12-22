/* [2차 출시 보류 — 작성 중, 아직 어떤 화면에서도 불러 쓰지 않음]
   이 자리 상권 (대표 2026-12-22 09:45 지시 → 10:00 2차 출시로 보류)
   자료(공개 파일, 기기 안 계산): jangdaejang-data data/shop/index.json · data/shop/p/{시군구}.json.gz(소상공인시장진흥공단 상가(상권)정보 가게 위치·업종, 엔진 scripts/shop_points.py)
     · data/shop/sk/{시군구}.json(서울시 상권분석서비스 상권 × 업종 추정매출·점포·길단위인구 / 경기도 발달 골목 상권 추정 매출)
   남은 일: 반경 300m 같은 업종 수·주변 업종 구성·개업·폐업·추정매출 화면(html/mount), parcel/·comm-view 연결, 내 비서 shop_area 도구, 시험.
   지금 있는 것: 점 파일 풀기·거리·날짜 표기 도우미만. */
(function (root) {
  'use strict';
  const SBIZ = 'https://bigdata.sbiz.or.kr';
  const lastDay = ym => { const y = +ym.slice(0, 4), m = +ym.slice(4, 6); const d = new Date(Date.UTC(y, m, 0)).getUTCDate(); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
  const qDates = q => { const y = q.slice(0, 4), n = +q.slice(4); return [`${y}-${String((n - 1) * 3 + 1).padStart(2, '0')}-01`, lastDay(y + String(n * 3).padStart(2, '0'))]; };
  function dist(lon1, lat1, lon2, lat2) { const k = Math.PI / 180, x = (lon2 - lon1) * k * Math.cos((lat1 + lat2) / 2 * k), y = (lat2 - lat1) * k; return Math.sqrt(x * x + y * y) * 6371000; }
  function decode(doc) {
    if (!doc || !doc.x) return null;
    const n = doc.x.length, lon = new Float64Array(n), lat = new Float64Array(n); let x = doc.x0;
    for (let i = 0; i < n; i++) { x += doc.x[i]; lon[i] = x / 1e5; lat[i] = (doc.y0 + doc.y[i]) / 1e5; }
    return { g: doc.g, n, lon, lat, s: doc.s, d: doc.d, a: doc.a, sc: doc.sc, dn: doc.dn, an: doc.an, nm: doc.nm || {}, h: doc.h || null, ym: doc.ym || '', got: doc.got || '', q: doc.q };
  }
  const API = { decode, dist, lastDay, qDates, SBIZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_SHOPHERE = API;
})(typeof window !== 'undefined' ? window : globalThis);
