/* 대기오염(에어코리아)·지하철 역별 월 승하차 공개 자료 읽기 — 대표 12/25 10:02 '지금 할 수 있는 일이면 지금 해'(대기오염 공개 승인, 생활 장부 '화면 미연결' 승하차).
   자료: jangdaejang-data data/air/now.json(엔진 living_api.build_air — 공공누리 제3유형: 원래 측정값·측정 시각·항목 이름 그대로) ·
         data/subway/ride.json(엔진 living_api.build_subway_ride — 서울 열린데이터 CardSubwayTime 월 합계 그대로, 최근 13개월, 서울 시내와 1·4호선·경의중앙선·경춘선 등 수도권 일부 구간 역 — 수도권 모든 역은 아님).
   여기서는 값을 바꾸거나 평균·순위를 만들지 않아요. 고르는 것만 해요: 대기는 그 지역 가운데에서 가까운 측정소(측정소 위치는 엔진이 이름으로 어림한 것),
   승하차는 역 이름이 같은 역. AI 도구 public_stats(topic air·ride)와 통계 모음 바로 보기가 이 함수로 같은 값을 보여 줘요. window.JDJ_AIRRIDE, node require. 시험: node tools/air-ride-test.js */
(function (root) {
  'use strict';
  const KOGL = { t: '공공누리 제3유형(출처표시·변경금지)', url: 'https://www.kogl.or.kr/info/licenseType3.do' };
  const AIR_SRC = { t: '한국환경공단 에어코리아 대기오염정보(공공데이터포털 15073861)', url: 'https://www.data.go.kr/data/15073861/openapi.do' };
  const RIDE_SRC = { t: '서울 열린데이터광장 서울시 지하철 호선별 역별 시간대별 승하차 인원 정보', url: 'https://data.seoul.go.kr/dataList/OA-12252/S/1/datasetView.do' };
  const rad = d => d * Math.PI / 180;
  const km = (a, b) => { const R = 6371, dl = rad(b[1] - a[1]), dg = rad(b[0] - a[0]), h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const ymKo = ym => /^\d{6}$/.test(String(ym || '')) ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4, 6)}월` : '';
  const n0 = v => v == null || v === '' ? '-' : (typeof v === 'number' ? v.toLocaleString('ko-KR') : String(v));
  /** 대기 행(원래 칸 이름 그대로) → 객체 */
  function airRow(doc, r) { const o = {}; (doc.cols || []).forEach((c, i) => { o[c] = r[i]; }); return o; }
  /** 한 측정소 글(원값 그대로): '강남구(서울, 도시대기) 2026-12-25 06:00 — PM10 45㎍/㎥(1시간 등급 보통) · PM2.5 30㎍/㎥(1시간 등급 보통)' */
  function airLine(doc, o) {
    const u = doc.unit || '㎍/㎥', g = (k, kk) => o[kk] ? `(1시간 등급 ${o[kk]})` : '';
    return `${o['측정소']}(${o['시도']}, ${o['측정망'] || '측정망 미표시'}) ${o['측정 시각'] || ''} — PM10 ${n0(o['PM10'])}${o['PM10'] != null && o['PM10'] !== '' ? u : ''}${g('PM10', 'PM10 1시간 등급')} · PM2.5 ${n0(o['PM2.5'])}${o['PM2.5'] != null && o['PM2.5'] !== '' ? u : ''}${g('PM2.5', 'PM2.5 1시간 등급')}`
      + (o['PM10 24시간 이동'] != null || o['PM2.5 24시간 이동'] != null ? ` · 24시간 이동 PM10 ${n0(o['PM10 24시간 이동'])} · PM2.5 ${n0(o['PM2.5 24시간 이동'])}` : '')
      + (o['PM10 상태'] || o['PM2.5 상태'] ? ` · 상태 ${[o['PM10 상태'], o['PM2.5 상태']].filter(Boolean).join('/')}` : '');
  }
  /** 가까운 측정소 n곳(위치 있는 곳만): pt = [경도, 위도] */
  function airNear(doc, pt, n) {
    const C = doc && doc.cols || [], iy = C.indexOf('위도'), ix = C.indexOf('경도');
    if (!doc || !Array.isArray(doc.s) || iy < 0 || ix < 0 || !pt) return [];
    return doc.s.filter(r => r[iy] != null && r[ix] != null).map(r => ({ r, d: km(pt, [r[ix], r[iy]]) })).sort((a, b) => a.d - b.d).slice(0, n || 3).map(x => airRow(doc, x.r));
  }
  /** 이름이 같은(또는 이름에 들어간) 측정소 — 위치가 없는 측정소도 찾음 */
  function airByName(doc, name, sidoShort) {
    const nm = String(name || '').replace(/\s/g, ''); if (!doc || !Array.isArray(doc.s) || !nm) return [];
    return doc.s.map(r => airRow(doc, r)).filter(o => (!sidoShort || String(o['시도']).indexOf(sidoShort) === 0) && (String(o['측정소']).replace(/\s/g, '') === nm || String(o['측정소']).replace(/\s/g, '').replace(/\(.*\)/, '') === nm.replace(/(구|시|군)$/, '') + (nm.match(/(구|시|군)$/) || [''])[0]));
  }
  /** 승하차: 역 이름 → { name, ln, rows:[[연월, 승차, 하차]] 최근 3달, ago:[연월, 승차, 하차] 1년 전 같은 달 } | null */
  function rideOf(doc, name) {
    const k = String(name || '').replace(/\s/g, '').replace(/역$/, '').replace(/\([^)]*\)/, '');
    const S = doc && doc.s, ms = doc && doc.months || []; if (!S || !k || !S[k]) return null;
    const [ln, vals] = S[k], all = ms.map((m, i) => [m, ...(vals[i] || [null, null])]).filter(x => x[1] != null);
    if (!all.length) return null;
    const last = all[all.length - 1], agoYm = String(+last[0].slice(0, 4) - 1) + last[0].slice(4), ago = all.find(x => x[0] === agoYm) || null;
    return { name: k, ln: ln || [], rows: all.slice(-3), ago, last };
  }
  const API = { KOGL, AIR_SRC, RIDE_SRC, airRow, airLine, airNear, airByName, rideOf, ymKo, n0 };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_AIRRIDE = API;
})(typeof window !== 'undefined' ? window : globalThis);
