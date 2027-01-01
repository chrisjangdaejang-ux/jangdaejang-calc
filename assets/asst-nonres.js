/* 내 비서 — 비주거 부동산 순위(건물·상가·사무실·공장·창고·토지·오피스텔·빌라·단독·다가구). engine docs/collab/58 3순위(대표 12/12 14:24):
   '건물·상가·토지·공장·창고 질문에는 가진 자료를 쓰는 도구를 AI 에 붙이고, 아파트 순위로 바꿔치기 금지 · 자료가 없다고만 끝내지 말고 가진 자료 범위에서 최대한 전문적으로'.
   자료(jangdaejang-data gh-pages, 엔진이 국토교통부 실거래로 만든 것 — 금액 만 원):
     comm/{구}.json  tr.g 통건물(일반 건물 한 채) · tr.c 집합(구분상가·사무실 한 칸) 최근 거래 300건 [계약일, 동, 지번(일부 가림), 용도, 용도지역, 건물면적, 대지면적, 층, 금액, 표시(1 직거래·2 지분·4 신고가), 준공, 추정 위치]
                     sum.g/c.hi1 최근 1년 최고가 거래 · ind.tr 공장·창고 거래(같은 모양)
     land/{구}.json  e[동].pj[지목] = [일반 거래 수, 25%, 가운데, 75%, 90%, 지분 거래 수, 지분 가운데] ㎡당 원(최근 36개월) — 땅은 필지별 거래가 아니라 동별 분포만
     offi/{구}.json  units [{d 동, j 지번, n 이름, a 대표 전용, s [시작 칸, 월별 ㎡당 만 원…]}] (hm 첫 달 · to 마지막 달)
     villa/{구}.json b [{n, d, j, t 유형, p 최근 거래가, a 전용, l 대지권, dt 계약일, pp 대지지분 3.3㎡당}]
     house/{구}.json rt 최근 거래 30건 [계약일, 동, 유형, 지번(가림), 연면적, 대지, 준공, 금액, 거래 유형]
   지번은 자료에 있는 그대로(국토교통부가 가린 '6**' 는 가린 채로). 질문 원문은 받지 않음. 브라우저 window.JDJ_NONRES · node require */
(function (root) {
  'use strict';
  const PY = 3.3058;
  /* 꼬마빌딩 기준 — 지역 규칙과 함께 한 곳(대표 12/26 22:31 "ChatGPT처럼 — 지역마다 시세가 크게 다르니 작은 규모에 건물치고 크지 않은 금액").
     답 구성 규칙 assets/asst-style.js 도 이 값을 씀. 금액 만 원 · 연면적 ㎡. 사용자가 금액·면적을 말하면 그 값이 우선(빈 쪽만 이 규칙으로 채우지 않고 통째로 사용자 값).
     · 서울·수도권 주요 지역(capital): 20억~100억 원
     · 그 밖: 그 시·군·구 통건물 거래(같은 기간)의 하위 q[0]~q[1] 구간(건물치고 크지 않은 금액) — 거래가 minN 건 미만이면 금액으로 거르지 않고 밝힘
     · 규모: 그 지역 통건물 연면적 gq 분위를 gfa[0]~gfa[1]㎡ 사이로(작은 건물) */
  const KKOMA = {
    capital: { re: /^(서울|경기\s*(과천|성남|하남|광명|안양시\s*동안|용인시\s*수지|수원시\s*영통))/, pMin: 200000, pMax: 1000000, said: '서울·수도권 주요 지역 기본 20억~100억 원' },
    q: [0.2, 0.6], minN: 8, gq: 0.9, gfa: [1000, 1000],   // 꼬마빌딩 연면적 기준은 어디서나 1,000㎡ 미만 하나(서초 1,100·강남 1,000 으로 갈리던 것)
   
    minGfa: 50, wideQ: [0.1, 0.8],   // 연면적 50㎡ 미만(창고·농막 같은 작은 시설 — 운영 화순 '기타 11.1㎡ 2,113만 원')은 꼬마빌딩에서 뺌
     wideGfa: [1000, 1000], want: 10,   // 후보가 want 건보다 적으면 한 번 넓힘(ChatGPT #800 13:52Z — 고정 경계가 작은 통건물 후보를 떨어뜨리지 않게) · 넓힌 범위를 밝힘
    noUse: /(공장|창고|동물|식물|자원순환|위험물|분뇨|묘지|장례|발전|교정|군사)/,   // 꼬마빌딩이 아닌 용도(축사·공장·창고 등)
    label: '지역마다 다름 — 서울·수도권 주요 지역 20억~100억 원, 그 밖은 그 시·군·구 통건물 거래의 하위 20~60% 금액대 · 연면적 1,000㎡ 미만 · 근린생활·업무·판매·숙박 같은 건물(공장·창고·축사 제외)',
    ask: '기준(실거래가 순 · 대지 3.3㎡당 순 · 규모 · 지역별)과 예산'
  };
  const qOf = (a, q) => { const v = a.slice().sort((x, y) => x - y); if (!v.length) return 0; const i = (v.length - 1) * q, lo = Math.floor(i); return v[lo] + (v[Math.min(lo + 1, v.length - 1)] - v[lo]) * (i - lo); };
  const roundWon = m => m >= 100000 ? Math.round(m / 10000) * 10000 : m >= 10000 ? Math.round(m / 1000) * 1000 : Math.round(m / 100) * 100;   // 억 단위(10억 이상)·천만 단위
  /** 꼬마빌딩 금액·규모 범위 — rows(그 지역 같은 기간 통건물 거래) · o.regionName · o.pMin/pMax/gMax(사용자 값) → { pMin, pMax, gMax, said, gSaid } */
  function kkomaRange(rows, o, wide) {
    const C = KKOMA.capital, user = !!(o.pMin || o.pMax), out = { pMin: o.pMin || 0, pMax: o.pMax || 0, gMax: o.gMax || 0, user }, Q = wide ? KKOMA.wideQ : KKOMA.q, GF = wide ? KKOMA.wideGfa : KKOMA.gfa;
    if (user) out.said = `말씀하신 금액 ${o.pMin ? won(o.pMin) : ''}~${o.pMax ? won(o.pMax) : ''}`;
    else if (C.re.test(String(o.regionName || '').replace(/특별시|광역시|특별자치시|특별자치도/g, '').replace(/^경기도/, '경기').trim())) { out.pMin = C.pMin; out.pMax = C.pMax; out.said = C.said; }
    else { const A = rows.map(r => r.amt).filter(v => v > 0);
      if (A.length >= KKOMA.minN) { out.pMin = roundWon(qOf(A, Q[0])); out.pMax = roundWon(qOf(A, Q[1])); out.said = `${o.regionName} 통건물 거래 ${A.length}건의 하위 ${Math.round(Q[0] * 100)}~${Math.round(Q[1] * 100)}% 금액대 ${won(out.pMin)}~${won(out.pMax)}(그 지역에서 건물치고 크지 않은 금액)`; }
      else out.said = `${o.regionName} 통건물 거래가 ${A.length}건뿐이라 금액으로 거르지 않았어요`; }
    if (o.gMax) out.gSaid = `말씀하신 연면적 ${num(o.gMax)}㎡ 미만`;
    else { const G = rows.filter(r => !out.pMax || (r.amt >= out.pMin && r.amt <= out.pMax)).map(r => r.ba > 0 ? r.ba : r.tot).filter(v => v > 0);
      const g0 = G.length >= KKOMA.minN ? Math.round(qOf(G, KKOMA.gq) / 100) * 100 : GF[1];
      out.gMax = Math.max(GF[0], Math.min(GF[1], g0));
      out.gSaid = G.length >= KKOMA.minN ? `연면적 ${num(out.gMax)}㎡ 미만(이 금액대 거래 연면적의 ${KKOMA.gq * 100}% 지점을 ${num(GF[0])}~${num(GF[1])}㎡ 안으로)` : `연면적 ${num(out.gMax)}㎡ 미만(기본 — 거래가 적어 분포로 정하지 않음)`; }
    return out;
  }
  const IND_USE = /(공장|창고)/;   // 상업업무용 자료 안 공장·창고 용도(지도 공장·창고 묶음과 같은 낱말)
  const KINDS = {
    building: { f: 'comm', t: '건물(통건물·꼬마빌딩)', unit: '대지 3.3㎡당', src: '국토교통부 상업업무용 부동산 매매 실거래가' },
    shop: { f: 'comm', t: '상가·사무실(구분 호실)', unit: '전용 3.3㎡당', src: '국토교통부 상업업무용 부동산 매매 실거래가' },
    factory: { f: 'comm', t: '공장·창고', unit: '건물 3.3㎡당', src: '국토교통부 공장 및 창고 등 부동산 매매 실거래가' },
    land: { f: 'land', t: '땅(토지)', unit: '3.3㎡당', src: '국토교통부 토지 매매 실거래가' },
    offi: { f: 'offi', t: '오피스텔', unit: '전용 3.3㎡당', src: '국토교통부 오피스텔 매매 실거래가' },
    villa: { f: 'villa', t: '빌라(연립·다세대)', unit: '대지지분 3.3㎡당', src: '국토교통부 연립·다세대 매매 실거래가' },
    house: { f: 'house', t: '단독·다가구 주택', unit: '대지 3.3㎡당', src: '국토교통부 단독·다가구 매매 실거래가' },
    rent: { f: 'comm', t: '상권 임대료·수익률', unit: '', src: '한국부동산원 상업용부동산 임대동향조사(R-ONE)' },
    jeonse: { f: 'rent', t: '전세(아파트·빌라·오피스텔)', unit: '', src: '국토교통부 아파트·연립다세대·오피스텔 전월세 실거래' }
  };
  /** 만 원 → '12억 3,000만 원' */
  function won(m) { if (+m > 0 && +m < 0.95) { const w = Math.round(m * 1e4); return w >= 1000 ? `${Math.round(w / 1000)}천 원` : `${w.toLocaleString('ko-KR')}원`; } m = Math.round(+m || 0); const e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e.toLocaleString('ko-KR')}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e.toLocaleString('ko-KR')}억 원` : `${r.toLocaleString('ko-KR')}만 원`; }
  const ymd8 = v => { const s = String(v || ''); return s.length >= 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : s.length >= 6 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` : s; };
  const ymKo = ym => { const s = String(ym || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s; };
  function ymAdd(ym, k) { let y = +String(ym).slice(0, 4), m = +String(ym).slice(4, 6) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return `${y}${String(m).padStart(2, '0')}`; }
  const num = v => Math.round(+v || 0).toLocaleString('ko-KR');
  const sq = v => (+v > 0 ? (Math.round(+v * 10) / 10).toLocaleString('ko-KR') : '');

  /** 공개 자료의 가린 지번('6**')을 화면 굵은 글씨 표시(**)와 헷갈리지 않는 전각 별표로('6＊＊') — 대표 12/18 21:57 '6\\*\\*'로 깨져 보임 */
  const mj = j => String(j || '').replace(/\*/g, '＊');
  /** 지번을 보여 줄 종류(12/25 사용자 점검 #654-8: 상가 답에 지번 '역삼동 7＊＊-＊＊'가 그대로 — 지도 카드는 '지번은 보여 드리지 않아요'):
      국토교통부가 가리거나 일부만 공개하는 상가·건물·공장·토지·단독·다가구는 비서 답에서도 지번을 빼요. 빌라·오피스텔(공개 지번)은 그대로 */
  const SHOWJ = kind => kind === 'villa' || kind === 'offi';
  /** 질문 속 기간 → 열쇠(대표 12/18 22:10 상식 시험: '올해·최근 3개월·작년'을 물어도 늘 최근 12개월로 찾던 것).
      'm3' 최근 3개월 · 'ty' 올해 · 'ly' 작년 · 'lly' 재작년 · 'y2025' 그해 · 'ym202605' 그달 · 'pm' 지난달 · 'tm' 이번 달 · 'ly-h1'·'pq'·'pw' 등 반기·분기·주(trade-list calKey) · '' 말 안 함(기본 최근 1년) */
  function periodKey(t, today) {
    const s = String(t || ''), TL = TLR();
    { const k = s.trim(), x = /^(20\d\d)[-.\/]?(\d{2})?$/.exec(k); if (/^m\d{1,2}$/.test(k) || (TL && TL.CAL_KEY && TL.CAL_KEY.test(k))) return k; if (x && (!x[2] || (+x[2] >= 1 && +x[2] <= 12))) return x[2] ? 'ym' + x[1] + x[2] : 'y' + x[1]; }   // 열쇠 그대로 · '2026-03' · '2026'
    /* 날짜 범위(3회차 qa0106 AI 가 period '2024-12-27~2026-12-27'): 끝 달까지 몇 달인지로 mNN(최대 36) — 끝이 오늘 근처일 때만(지난 기간 한 조각은 아래 연·월 규칙) */
    let r = /(\d{4})[-.\/]?(\d{2})(?:[-.\/]?(\d{2}))?\s*[~\-–]\s*(\d{4})[-.\/]?(\d{2})(?:[-.\/]?(\d{2}))?/.exec(s);
    /* 달력에 맞춘 범위('2026-01~2026-06')나 이미 지난 범위는 그 날짜 그대로 — 달 수로 바꾸면 최근 6개월이 되던 것 */
    if (r && today) { const e = (y, m) => String(new Date(Date.UTC(+y, +m, 0)).getUTCDate()).padStart(2, '0'), a = r[1] + r[2] + (r[3] || '01'), b = r[4] + r[5] + (r[6] || e(r[4], r[5])), td = String(today).replace(/\D/g, '').slice(0, 8), old = Date.UTC(+td.slice(0, 4), +td.slice(4, 6) - 1, +td.slice(6) - 31);
      if (+r[2] >= 1 && +r[2] <= 12 && +r[5] >= 1 && +r[5] <= 12 && a <= b && ((a.slice(6) === '01' && b.slice(6) === e(r[4], r[5])) || Date.UTC(+r[4], +r[5] - 1, +b.slice(6)) < old)) return `r${a}-${b}`; }
    if (r) { const n = r[3] && r[6] ? Math.round((Date.UTC(+r[4], +r[5] - 1, +r[6]) - Date.UTC(+r[1], +r[2] - 1, +r[3])) / 864e5 / 30.44) : (+r[4] - +r[1]) * 12 + (+r[5] - +r[2]) + 1; if (n >= 1) return 'm' + Math.min(36, n); }
    const ck = TL && TL.calKey ? TL.calKey(s) : ''; if (ck && !/^(y\d{4}-m\d\d|y\d{4}|a\d+)$/.test(ck) && !(/\d\s*개월/.test(s) && !/[-|]/.test(ck))) return ck;   // 달력 말(작년 하반기·이번 달·지난 분기·지난주…)은 trade-list calKey 한 곳에서
    let m = /(\d{4})\s*년\s*(\d{1,2})\s*월/.exec(s); if (m && +m[2] >= 1 && +m[2] <= 12) return 'ym' + m[1] + String(+m[2]).padStart(2, '0');
    m = /(\d{1,2})\s*개월/.exec(s); if (m && +m[1] >= 1) return 'm' + Math.min(36, +m[1]);
    m = /(\d{4})\s*년(?!\s*\d{1,2}\s*월)/.exec(s); if (m && +m[1] >= 2006 && +m[1] <= 2100) return 'y' + m[1];
    m = /(?:최근|지난)\s*(\d)\s*년/.exec(s); if (m && +m[1] >= 1) return 'm' + Math.min(36, +m[1] * 12);
    m = /(?:최근|지난|직전)\s*(\d{1,2})\s*분기|(?<!\d)(\d{1,2})\s*분기\s*(?:동안|연속|간|치)/.exec(s); if (m && +(m[1] || m[2]) >= 1 && !ck) return 'm' + Math.min(36, +(m[1] || m[2]) * 3);   // '최근 12분기' = 최근 36개월(달력 분기 번호가 아님)
    if (/(최근|지난)\s*(한\s*)?1?\s*년/.test(s)) return 'm12';
    return ck || '';
  }
  /** 열쇠 + 자료 마지막 달(to) → { from, till, label } (없으면 null) */
  function periodRange(key, to) {
    key = String(key || ''); to = String(to || '').slice(0, 6); if (!key || !/^\d{6}$/.test(to)) return null;
    const Y = +to.slice(0, 4), mo = ym => `${ym.slice(0, 4)}년 ${+ym.slice(4, 6)}월`;
    const span = (a, b) => a.slice(0, 4) === b.slice(0, 4) ? (a === b ? mo(a) : `${a.slice(0, 4)}년 ${+a.slice(4, 6)}~${+b.slice(4, 6)}월`) : `${mo(a)}~${mo(b)}`;
    let from, till, said;
    let m = /^m(\d{1,2})$/.exec(key);
    if (m) { const n = Math.max(1, Math.min(36, +m[1])); from = ymAdd(to, -(n - 1)); till = to; said = `최근 ${n % 12 === 0 ? n / 12 + '년' : n + '개월'}`; }
    else if (key === 'all') { from = '000000'; till = to; said = '공개 자료 전체 기간'; }   // 최근 거래가 없을 때 이전 거래 참고(대표 12/24 22:05)
    else if (key === 'ty') { from = `${Y}01`; till = to; said = '올해'; }
    else if (key === 'ly') { from = `${Y - 1}01`; till = `${Y - 1}12`; said = '작년'; }
    else if (key === 'lly') { from = `${Y - 2}01`; till = `${Y - 2}12`; said = '재작년'; }
    else if (key === 'pm') { from = till = ymAdd(to, -1); said = '지난달'; }
    else if ((m = /^y(\d{4})$/.exec(key))) { from = `${m[1]}01`; till = `${m[1]}12` > to ? to : `${m[1]}12`; said = `${m[1]}년`; }
    else if ((m = /^ym(\d{6})$/.exec(key))) { from = till = m[1]; said = mo(m[1]); }
    else if ((m = /^r(\d{8})-(\d{8})$/.exec(key))) { const C = TLR().calRange(key, m[2]); from = m[1].slice(0, 6); till = m[2].slice(0, 6); said = C ? C.label : ''; return Object.assign({ from, till, f: m[1], t: m[2], label: said, span: said }, from > to ? { empty: 1 } : {}); }   // 날짜까지 정해진 기간(분기·반기·주)
    else return null;
    if (from > to) return { from, till, label: said, empty: 1 };
    const sp = span(from, till);
    /* 기간 이름에 달 묶음('최근 24개월(2024년 12월~2026년 11월)')을 붙이지 않음(대표 12/20 '달이 아니라 실제 날짜' · P0 qa0106 12/27 표 제목에 달 묶음이 두 번):
       실제 계약 날짜는 기준 줄(asOf '최근 2년 2024.12.01~2026.11.12 계약')이 적음 — 이름은 '최근 2년'·'올해'처럼 말한 그대로. 연·달을 집어 말한 기간(2025년·2026년 3월)은 그 이름 */
    return { from, till, label: /^(y|ym)\d/.test(key) ? sp : said, span: sp };
  }
  /** '작년·올해·재작년·지난달'은 오늘 날짜로 정함 — 자료 마지막 달로 정하면 1월(자료는 아직 지난해 12월까지)에 '작년'이 재작년이 됨(2027.01.01 에 '작년 순위'가 2025년으로 나가던 것) */
  function absKey(key, today) {
    const d = String(today || '').replace(/\D/g, '').slice(0, 6), y = +d.slice(0, 4); if (!/^\d{6}$/.test(d)) return String(key || '');
    const s0 = ({ ty: 'y' + y, ly: 'y' + (y - 1), lly: 'y' + (y - 2), pm: 'ym' + ymAdd(d, -1), tm: 'ym' + d })[key]; if (s0) return s0;
    if (!key || /^(m\d+|y\d{4}|ym\d{6}|all|r\d{8}-\d{8})$/.test(key)) return String(key || '');
    const TL = TLR(), C = TL && TL.calRange ? TL.calRange(key, String(today).replace(/\D/g, '').slice(0, 8)) : null; if (!C) return '';
    return C.from.slice(0, 6) === C.to.slice(0, 6) && C.from.slice(6) === '01' && +C.to.slice(6) >= 28 ? 'ym' + C.from.slice(0, 6) : `r${C.from}-${C.to}`;
  }
  /** 기간의 끝 날 YYYYMMDD(9월이면 30일까지) */
  const endDay = P => P.t || P.till + String(new Date(Date.UTC(+P.till.slice(0, 4), +P.till.slice(4, 6), 0)).getUTCDate()).padStart(2, '0');
  const TXK = { building: ['bldg', 'indu'], shop: ['comm', 'bldg'], factory: ['indu'], villa: ['villa'], house: ['house'] };
  /** 말한 기간의 거래를 원자료 연도 파일(거래 목록·지도와 같은 tx — trade-list loadTx)로 모두 채움 → { per, zero(모두 읽음), n(그 기간 신고 수, 동이 있으면 그 동), say, fail, part }.
      구 요약 파일은 최근 300건·30건·3년뿐이라 그보다 앞 기간은 '없음'이 아니라 '안 읽음'이던 것. 원자료를 못 받은 구는 요약 파일 그대로 두고 그렇다고 밝힘.
      o = { kind, per(absKey 로 바꾼 기간 열쇠), today, TL, getJ, getBin, dong } */
  const TLR = () => root.JDJ_TLIST || (typeof require === 'function' ? (() => { try { return require('./trade-list.js'); } catch (e) { return null; } })() : null);
  /** 자료 확인 판정(trade-list coverage 한 곳) — 거래 줄을 직접 넣어 주는 창구(색인 없음)는 준 줄을 전부로 봄 */
  function covOf(TL, rows, f, t, st) { if (!rows && st === 'none') return { zero: false, none: 1, absent: 1, fail: [], say: '이 종류 공개 거래 자료 파일이 없는 지역이에요' }; if (rows && !rows.tx) return { zero: true, none: 0, fail: [], say: '' }; const C = (TL && TL.coverage) || (TLR() || {}).coverage; return C ? C(rows, f, t) : { zero: false, none: 1, fail: [], say: '거래 원자료를 지금 받지 못했어요' }; }
  /** 거래 원자료 한 종류 읽기 → { st, rows } — #1040 loadSrc 와 같은 약속: 'ok' 색인을 읽음(못 받은 해는 rows.tx.fail·rows.miss) · 'none' 파일이 없음(404) · 'lost' 못 받음(까닭을 모르면 lost).
      공용 함수(trade-list loadSrc)가 있으면 그것을, 없으면 여기서 색인을 읽어 같은 뜻으로 */
  async function srcOf(TL, kind, code, o) {
    if (!TL || !TL.loadTx) return { st: 'lost', rows: null };
    if (TL.loadSrc) { const S = await TL.loadSrc(kind, code, o).catch(() => null); return S && S.st !== 'na' ? S : { st: 'lost', rows: null }; }
    let idx = null, st = 'lost'; if (o.getJ) { try { idx = await o.getJ('tx/' + kind + '/' + code); } catch (e) { if (e && e.status === 404) st = 'none'; } }
    const rows = o.getJ && !(idx && idx.y) ? (st === 'none' ? null : await TL.loadTx(kind, code, o).catch(() => null)) : await TL.loadTx(kind, code, Object.assign({}, o, idx ? { idx } : {})).catch(() => null);
    return rows ? { st: 'ok', rows } : { st, rows: null };
  }
  async function fill(docs, o) {
    const TL = o.TL, td = String(o.today || '').replace(/\D/g, '').slice(0, 8), toM = docs.map(x => String(((x.doc0 || x.doc) || {}).to || '')).sort().pop() || td.slice(0, 6), P = periodRange(o.per, /^m\d/.test(o.per) ? toM : td.slice(0, 6));
    if (!P || P.from === '000000') return null;
    const f = P.f || P.from + '01', t = endDay(P), names = String(o.dong || '').split(',').map(x => x.replace(/\s/g, '').replace(/동$/, '')).filter(Boolean), inD = d => !names.length || names.some(n => String(d || '').replace(/\s/g, '').indexOf(n) === 0), CV = []; let n = 0;
    const one = async x => {
      const d0 = x.doc0 = x.doc0 || x.doc;
      if (o.kind === 'offi') {   // 오피스텔: 구 파일의 개별 계약 목록(최근 3년)
        const all = [].concat(...(d0.units || []).map(u => (Array.isArray(u.t) ? u.t : []))).filter(r => Array.isArray(r)), st = ymAdd(String(d0.to || ''), -35) + '01', pm = d0.to ? endDay({ till: ymAdd(String(d0.to), -1) }) : '', lastD = [all.map(r => String(r[0])).sort().pop() || '', pm].sort().pop();   // 자료 끝 = 실제 마지막 계약일(거래가 드문 구는 자료 달의 앞 달 끝까지) — 자료 달 끝으로 어림하면 아직 신고 전인 주를 '0건'이라고 함
        n += [].concat(...(d0.units || []).filter(u => inD(u.d)).map(u => (Array.isArray(u.t) ? u.t : []))).filter(r => String(r[0]) >= f && String(r[0]) <= t).length;
        x.doc = Object.assign({}, d0, { per: { f, t } }); CV.push([x.name, covOf(TL, { tx: { idx: { from: st, to: lastD }, first: st, last: lastD, fail: [] } }, f, t)]); return; }
      const K = TXK[o.kind]; if (!K || !TL || !TL.loadTx) return;
      const S = await Promise.all(K.map(k => srcOf(TL, k, x.code, { from: f, to: t, getJ: o.getJ, getBin: o.getBin }))), L = S.map(s => s.rows);
      /* 첫 종류가 본 자료, 둘째(상가에 섞인 '한 칸' 일반 건물 · 통건물에 섞인 공장 자료 속 다른 용도)는 보탬 — 보탬 자료는 못 받은 것만 봄(시작 해가 다르거나 파일이 없는 지역은 괜찮음) */
      const C = L.map((r, i) => { const c = covOf(TL, r, f, t, S[i].st); return i && !c.fail.length && S[i].st !== 'lost' ? { zero: true, none: 0, fail: [], say: '' } : c; }), bad = C.find(c => c.none) || C.find(c => c.fail.length) || C.find(c => !c.zero) || C[0]; CV.push([x.name, bad]);
      const like = { shop: z => unitLike([0, 0, 0, 0, 0, z.area, z.land]), building: z => z.land > 0 && !IND_USE.test(String(z.sub || '')) }[o.kind];
      const R = L.map((r, i) => (r || []).filter(z => z.date >= f && z.date <= t && (!i || !like || like(z)))); R.forEach(r => { n += r.filter(z => inD(z.dong)).length; });
      if (C.some(c => c.none || c.fail.length)) return;   // 일부만 받았으면 섞지 않고 요약 파일 그대로(못 받았다고 밝힘)
      const raw = r => [r.date, r.dong, r.jibun || '', r.sub || '', r.zone || '', r.area || 0, r.land || 0, r.floor == null ? null : r.floor, r.amt, (r.direct ? 1 : 0) | (r.share ? 2 : 0), r.by || 0], old = {};
      if (o.kind === 'house') { x.doc = Object.assign({}, d0, { ta: R[0].map(r => [r.date, r.dong, r.sub || '', r.jibun || '', r.area || 0, r.land || 0, r.by || 0, r.amt, r.direct === 1 ? '직거래' : r.direct === 0 ? '중개거래' : '']) }); return; }
      if (o.kind === 'villa') { (d0.b || []).forEach(b => { old[[b.d, b.j, b.n].join('|')] = b; }); x.doc = Object.assign({}, d0, { b: R[0].map(r => { const b = old[[r.dong, r.jibun, r.name].join('|')] || {}; return { d: r.dong, j: r.jibun || '', n: r.name || '', t: b.t || '', a: r.area || 0, l: r.land || 0, p: r.amt, pp: r.land > 0 ? Math.round(r.amt / r.land * PY) : 0, dt: r.date, y: b.y || 0 }; }) }); return; }
      if (o.kind === 'factory') { x.doc = Object.assign({}, d0, { full: 1, ind: { tr: { g: [], c: R[0].map(raw) } } }); return; }
      (((d0.tr || {}).g) || []).forEach(g => { if (Array.isArray(g)) old[[g[0], g[1], g[8]].join('|')] = g; });   // 건축물대장 추정(연면적·위치)·준공은 요약 파일 줄에서
      const G = (o.kind === 'building' ? R[0].concat(R[1]) : R[1]).map(r => { const g = old[[r.date, r.dong, r.amt].join('|')], w = raw(r); if (g) { if (!w[10]) w[10] = g[10]; w[11] = g[11]; } return w; });
      x.doc = Object.assign({}, d0, { full: 1, sum: {}, tr: { g: G, c: o.kind === 'shop' ? R[0].map(raw) : [] } });
    };
    await pool(docs, one);
    return sumCov(CV, n, P, o.per);
  }
  /** 구마다의 자료 확인 결과를 하나로 — zero 는 모든 구를 모두 읽었을 때만 */
  function sumCov(CV, n, P, per) {
    const bad = CV.filter(c => !c[1].zero), g = {}; bad.forEach(c => { (g[c[1].say] = g[c[1].say] || []).push(c[0]); });
    const say = Object.keys(g).map(s => `${bad.length === CV.length && Object.keys(g).length === 1 ? '' : g[s].slice(0, 5).join('·') + (g[s].length > 5 ? ` 외 ${g[s].length - 5}곳` : '') + '은(는) '}${s}`).join(' · ');
    const lostN = CV.filter(c => (c[1].none && !c[1].absent) || c[1].fail.length).length, st = !CV.length ? 'lost' : !bad.length ? 'ok' : CV.every(c => c[1].absent) ? 'none' : CV.every(c => c[1].none) ? 'lost' : 'part';   // ok 모두 읽음(0건이면 정말 0건) · part 일부만 · lost 하나도 못 받음 · none 파일이 없는 지역
    return { per, label: P.label, n, st, lostN, zero: CV.length > 0 && !bad.length, lost: bad.some(c => c[1].none || c[1].fail.length), part: bad.length > 0 && !bad.every(c => c[1].none), say };
  }
  /* ---------- 도구가 읽다 잃은 자료를 한 곳에서 밝힘(1/2) ----------
     순위·찾기 도구는 저마다 파일을 여러 개 읽는데, 하나를 못 받으면 그 구·종류가 말없이 빠지거나 '거래가 없어요'가 됐음(파일을 하나씩 잃게 해 181가지를 돌려 68가지가 그랬음).
     watch(E) = 읽은 상태를 적는 자료 창구(E 는 그대로) · gapSay(결과, W) = 못 받은 것이 있으면 답에 밝히고, '없음'이었으면 '확인하지 못함'으로 바꿈.
     상태 뜻은 #1040 과 같음: 'none' 파일이 없음(404 — 못 받은 것이 아님) · 'lost' 못 받음. 창구가 까닭을 모르면(E.stOf 없음) lost */
  const GAP_NAME = [[/^price\/(\d{5})$/, '아파트 매매'], [/^rent\/(\d{5})$/, '아파트 전월세'], [/^rent\/v\/(\d{5})$/, '빌라 전월세'], [/^rent\/o\/(\d{5})$/, '오피스텔 전월세'], [/^rent\/d\/(\d{5})$/, '단독·다가구 전월세'], [/^villa\/(?:h\/)?(\d{5})$/, '빌라 매매'], [/^offi\/(\d{5})$/, '오피스텔 매매'], [/^house\/(\d{5})$/, '단독·다가구 매매'], [/^land\/(\d{5})$/, '토지'], [/^comm\/(\d{5})$/, '상가·건물'], [/^bmap\/(\d{5})$/, '통건물 거래'], [/^presale\/(\d{5})$/, '분양권·입주권'], [/^silv\/(\d{5})\//, '분양권·입주권'], [/^brief\/(?:wk\/)?(\d{5})$/, '최근 거래 흐름'], [/^s(\d\d)$/, '단지 목록'], [/^redev\/zone\/(?!index)(\d{5})?/, '정비구역 상세']];
  const TXN = { villa: '빌라 매매', house: '단독·다가구 매매', hrent: '단독·다가구 전월세', comm: '상가', bldg: '통건물', indu: '공장·창고', land: '토지', apt: '아파트 매매', rent: '아파트 전월세', offi: '오피스텔 매매' };
  function watch(E) {
    if (!E || typeof E !== 'object') return E;
    const W = Object.create(E), log = new Map(), t0 = Date.now();
    const wrap = (k, pathOf, empty) => { if (typeof E[k] !== 'function') return; W[k] = async (...a) => { const p = String(pathOf(...a)).replace(/\?.*$/, ''); let v; try { v = await E[k](...a); } catch (e) { log.set(p, e && e.status === 404 ? 'none' : 'lost'); throw e; }
      if (v == null || (empty && Array.isArray(v) && !v.length)) { const s = E.stOf ? E.stOf(p) : 'lost'; if (s === 'none' || s === 'lost') log.set(p, s); } else log.set(p, 'ok'); return v; }; };
    wrap('loadAux', p => p); wrap('loadNR', (f, c) => f + '/' + c); wrap('loadDoc', (f, c) => f + '/' + c); wrap('loadSido', s => s, 1); wrap('loadPrice', c => 'price/' + c); wrap('loadUnits', c => 'price/' + c, 1); wrap('loadRent', c => 'rent/' + c);
    Object.defineProperty(W, '_watch', { value: { E, log, t0 } }); return W;
  }
  /** 못 받은 자료 → [{ path, gu, what, year }] — 못 받으면 답이 달라지는 거래·시세 자료만(역 위치·목록 파일 등은 각 도구가 따로 말함) */
  function gaps(W, ix) {
    const w = W && W._watch; if (!w) return []; const out = new Map(), nm = c => ((((ix || {}).sgg) || {})[c] || {}).name || '', TL = TLR();
    const put = p => { let m = /^tx\/([a-z]+)\/(\d{5})(?:\/(\d{4}))?/.exec(p); if (m) { out.set(p, { path: p, gu: nm(m[2]), what: TXN[m[1]] || '거래', year: m[3] || '' }); return; } for (const [re, t] of GAP_NAME) { m = re.exec(p); if (m) { out.set(p, { path: p, gu: m[1] && m[1].length === 5 ? nm(m[1]) : '', what: t, year: '' }); return; } } };
    w.log.forEach((st, p) => { if (st === 'lost') put(p); });
    if (TL && TL.LOSS) TL.LOSS.forEach((at, p) => { if (at >= w.t0 && w.log.has(p.replace(/\/\d{4}$/, ''))) put(p); });
    return [...out.values()];
  }
  function gapSay(r, W, ix, args) {
    if (!r || typeof r !== 'object' || (r.need && r.need.length)) return r;
    if (W._watch && W._watch.covered) return r;   // 도구가 말한 기간 원자료를 모든 구에서 다 읽었다고 확인함(요약 파일을 못 받은 것은 답에 영향 없음)
    const G = gaps(W, ix).filter(g => !(args && args.kind && args.kind !== 'building' && /^bmap\//.test(g.path))); if (!G.length) return r;
    const L = [...new Set(G.map(g => `${g.gu ? g.gu + ' ' : ''}${g.what}${g.year ? ` ${g.year}년` : ''}`))], say = `${L.slice(0, 4).join('·')}${L.length > 4 ? ` 외 ${L.length - 4}개` : ''} 자료를 지금 받지 못했어요`;
    const v = r.value && typeof r.value === 'object' && !Array.isArray(r.value) ? Object.assign({}, r.value) : {}, bare = r.ok && ((Array.isArray(v.rows) && !v.rows.length && !v.nums) || v.n === 0);
    v.data_gap = { st: r.ok && !bare ? 'part' : 'lost', lost: L.slice(0, 12), use: '못 받은 자료가 있는 답이에요. 이 사실을 답에 꼭 밝히고, 거래·후보가 없다거나 전체 순위·전체 건수라고 말하지 마세요' };
    const told = /(받지 못|불러오지 못|확인하지 못)/.test(String(v.head || ''));
    if (!r.ok || bare) {
      const cond = / — /.test(String(v.head || '')) ? String(v.head).split(' — ')[0] + ' — ' : '';   // 무엇을 찾았는지(지역·조건)는 남김
      if (!told) v.head = `${cond}${say}. 그래서 조건에 맞는 것이 있는지 확인하지 못했어요 — 없다는 뜻이 아니에요`;
      return Object.assign({}, r, { ok: false, why: r.why && !/^(nomatch|nodata)$/.test(r.why) ? r.why : 'nodata', value: v });
    }
    const o = Object.assign({}, r, { value: v, basis: [].concat(r.basis || [], `${say} — 그 자료는 빠진 답이에요`) });
    if (!told) v.head = `${v.head ? v.head + ' · ' : ''}주의: ${say}(그 자료는 빠진 답이에요)`;
    if (r.tbl && r.tbl.cap && !/받지 못/.test(r.tbl.cap)) o.tbl = Object.assign({}, r.tbl, { cap: `${r.tbl.cap} · ${say}` });
    return o;
  }
  async function pool(list, f) { const Q = list.slice(); await Promise.all(Array.from({ length: Math.min(8, Q.length) }, async () => { while (Q.length) await f(Q.shift()); })); }
  /** 결과가 비었을 때 할 말: 모두 읽었고 신고도 0건일 때만 '신고된 거래가 없었어요' */
  function noneSay(cov, where, when) {
    const w = `${where ? where + '에는 ' : ''}${when}`;
    if (!cov) return `${w} 자료를 모두 확인하지 못해 거래가 없다고 말할 수 없어요`;
    /* 못 받은 자료가 있으면 '조건에 맞는 것은 없어요'라고 단정하지 않음(땅: 한 해를 못 받았는데 '신고 3건 있지만 맞는 것은 없어요'라던 것) */
    if (cov.n > 0 && !cov.zero) return `${w} 조건에 맞는 거래가 있는지 다 확인하지 못했어요 — ${cov.say}. 받은 자료에는 신고된 거래가 ${cov.n.toLocaleString('ko-KR')}건 있고 그 안에서는 맞는 것을 찾지 못했어요`;
    if (cov.n > 0) return `${w} 신고된 거래가 ${cov.n.toLocaleString('ko-KR')}건 있지만 물어보신 조건(금액·지분 제외·가운데값을 낼 만큼의 건수 등)에 맞는 것은 없어요`;
    return cov.zero ? `${w} 신고된 거래가 없었어요(그 기간 공개 자료를 모두 확인했어요)` : `${w} 거래가 있는지 확인하지 못했어요 — ${cov.say}. 거래가 없다는 뜻이 아니에요`;
  }
  /** ㎡당 값(만 원) — 종류마다 비교 면적: 건물·단독 대지, 상가·공장 건물(전용), 빌라·오피스텔은 이미 계산된 3.3㎡당 */
  function ppmOf(r, kind) {
    if (kind === 'villa' || kind === 'offi') return r.ppy > 0 ? r.ppy / PY : 0;
    const a = kind === 'building' || kind === 'house' ? (r.la > 0 ? r.la : r.ba) : r.ba;
    return a > 0 && r.amt > 0 ? r.amt / a : 0;
  }
  const medOf = a => { const v = a.slice().sort((x, y) => x - y), m = v.length >> 1; return v.length ? (v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) : 0; };
  /** 같은 구·같은 용도(없으면 같은 구, 그래도 적으면 전체) ㎡당 가운데 값보다 10배 넘게 싸거나 비싼 거래는 순위에서 뺌.
      대표 12/18 21:57: '서울 건물 제일 싼 거래'로 성수동1가 대지 618㎡ 1,000만 원(같은 날 같은 가린 지번 255억 거래와 함께 신고 — 일괄 거래 일부·입력 오류로 보임)이 1위로 나옴.
      면적이 없는 줄은 금액이 같은 무리 가운데 금액의 5% 아래일 때만 뺌. → { keep, out } */
  function dropOdd(rows, kind) {
    const grp = {}, gu = {}, all = [], amts = {};
    rows.forEach(r => { const v = ppmOf(r, kind); r._p = v; const k = r.g + '|' + (r.use || r.t || ''); if (v > 0) { (grp[k] = grp[k] || []).push(v); (gu[r.g] = gu[r.g] || []).push(v); all.push(v); } (amts[k] = amts[k] || []).push(r.amt); });
    const mAll = all.length >= 5 ? medOf(all) : 0, M = {}, MA = {};
    const ref = r => { const k = r.g + '|' + (r.use || r.t || ''); if (!(k in M)) M[k] = (grp[k] || []).length >= 5 ? medOf(grp[k]) : (gu[r.g] || []).length >= 5 ? medOf(gu[r.g]) : mAll; return M[k]; };
    const refA = r => { const k = r.g + '|' + (r.use || r.t || ''); if (!(k in MA)) MA[k] = (amts[k] || []).length >= 5 ? medOf(amts[k]) : 0; return MA[k]; };
    const keep = [], out = [];
    rows.forEach(r => {
      let odd = false;
      if (r._p > 0) { const m = ref(r); r._m = m; odd = m > 0 && (r._p < m * 0.1 || r._p > m * 10); r._hi = odd && r._p > m * 10; }
      else { const m = refA(r); r._ma = m; odd = m > 0 && r.amt < m * 0.05; }
      (odd ? out : keep).push(r);
    });
    return { keep, out };
  }
  /** 상업업무용·공장 거래 줄 → 행 (지분 거래는 일부 지분 값이라 빼고, 해제 거래는 엔진이 이미 뺌) */
  /** '일반 건물'로 신고됐지만 대지가 33㎡(10평) 미만인 줄 — 건물 한 동이 아니라 집합건물 한 칸(구분상가)으로 보임.
      대표 12/18 22:01: '그다음으로 싼 건물' → 중구 충무로4가 대지 10.3㎡·건물 136.6㎡ 2,000만 원 — '구분상가 같은데? 건물이 아니고?' */
  const unitLike = t => (+t[6] > 0 && +t[6] < 33) || (!(+t[6] > 0) && +t[5] > 0 && +t[5] < 33);   // 대지 10평(33㎡) 미만 — 시장·상가 안 한 칸(대지 5.8㎡·건물 9.3㎡ 같은 줄)이지 건물 한 동이 아님
  function commRows(doc, kind, gname, from) {
    const T = doc.tr || {};
    const tr = kind === 'factory' ? [].concat(((doc.ind || {}).tr || {}).g || [], ((doc.ind || {}).tr || {}).c || [])
      : kind === 'building' ? (T.g || []).filter(t => !unitLike(t))            // 건물: 한 동을 통째로 산 거래만
      : (T.c || []).concat((T.g || []).filter(unitLike));                       // 상가·사무실: 집합 한 칸 + 한 칸으로 보이는 '일반' 신고
    const hi1 = kind === 'factory' ? null : ((doc.sum || {})[kind === 'building' ? 'g' : 'c'] || {}).hi1;
    const all = tr.slice(); if (Array.isArray(hi1) && !(kind === 'building' && unitLike(hi1)) && !all.some(t => t[0] === hi1[0] && t[2] === hi1[2] && t[8] === hi1[8])) all.push(hi1);
    let oldest = '';
    tr.forEach(t => { const d = String(t[0]); if (!oldest || d < oldest) oldest = d; });
    const rows = [], shares = [], seen = new Set(); let indOut = 0;
    all.forEach(t => {
      if (!Array.isArray(t) || !(+t[8] > 0)) return;
      /* 통건물·구분상가 순위에서 공장·창고 용도 거래는 뺌(질문 해결 판정 10회차 — '통건물 투자 후보' 1위가 공장·창고, '통건물 10억 싼 거야?'에 창고시설 사례): 공장·창고는 kind factory 로 따로 */
      if (kind !== 'factory' && IND_USE.test(String(t[3] || ''))) { if (String(t[0]).slice(0, 6) >= from) indOut++; return; }
      /* 같은 날·같은 지번·같은 금액 줄은 한 거래로(같은 줄이 두 번 실렸거나, 한 건물 여러 호실을 한꺼번에 사고 호실마다 전체 금액이 적힌 일괄 거래) */
      const k = kind === 'building' ? [t[0], t[1], t[8], Math.round(+t[6] || 0)].join('|') : [t[0], t[1], t[2], t[8]].join('|'); if (seen.has(k)) { const r0 = rows.concat(shares).filter(r => r.k === k)[0];
        if (r0 && kind === 'building') { if (!r0.by && +t[10]) r0.by = +t[10]; if (!r0.j && t[2]) r0.j = String(t[2]); const e1 = Array.isArray(t[11]) ? t[11] : null; if (e1) { if (!r0.tot && +e1[4] > 0) r0.tot = Math.round(+e1[4]); if (!r0.xy && +e1[0] && +e1[1]) { r0.xy = [+e1[0], +e1[1]]; r0.xyg = e1[2]; } } return; }   // 같은 거래 두 줄(지도 자료 + 1년 최고가 줄 — 운영 v2 '중구 꼬마빌딩' 1·2위 중복 12/26): 한 줄로, 빠진 준공·연면적·위치만 채움
        if (r0 && (t[5] !== r0.ba0 || t[7] !== r0.fl)) r0.multi++; return; } seen.add(k);
      if (String(t[0]).slice(0, 6) < from) return;
      const share = !!(+t[9] & 2);   // 지분 거래 — 순위에서는 빼고 '참고'에만(대표 12/19: 무조건 빼지 말고 참고로)
      const g = kind === 'building', ba = +t[5] || 0, la = +t[6] || 0, area = g ? la : ba;
      const est = Array.isArray(t[11]) && t[11].length >= 5 ? t[11] : null;
      (share ? shares : rows).push({ raw: t, k, multi: 1, share, ba0: t[5], g: gname, d: t[1], j: String(t[2] || ''), use: t[3] || '', lu: t[4] || '', ba, la, fl: t[7], amt: +t[8], dt: String(t[0]), by: +t[10] || 0, direct: !!(+t[9] & 1), hi: !!(+t[9] & 4),
        tot: est && +est[4] > 0 ? Math.round(+est[4]) : 0, xy: Array.isArray(t[11]) && +t[11][0] && +t[11][1] ? [+t[11][0], +t[11][1]] : null, xyg: Array.isArray(t[11]) ? t[11][2] : null, ppy: area >= (g ? 33 : 10) ? +t[8] / area * PY : 0 });   // 면적이 아주 작게 신고된 줄(대지 3㎡ 등)은 3.3㎡당 비교에서 뺌
    });
    return { rows, shares, oldest: doc.full ? '' : oldest, n: tr.length, indOut };   // full = 그 기간 원자료를 모두 읽음(최근 300건 목록 아님)
  }
  function commLine(r, kind) {
    const where = `${r.g} ${r.d}${SHOWJ(kind) && r.j && r.j !== '*' ? ' ' + mj(r.j) : ''}`.trim();
    const sz = kind === 'building' ? [r.la ? `대지 ${sq(r.la)}㎡` : '', r.ba ? `건물(연면적) ${sq(r.ba)}㎡` : '', r.tot && Math.abs(r.tot - r.ba) > 1 ? `건축물대장 연면적 ${num(r.tot)}㎡(추정 위치 건물)` : ''] : [r.ba ? `${kind === 'factory' ? '건물' : '전용'} ${sq(r.ba)}㎡` : '', r.fl != null && r.fl !== '' ? `${r.fl}층` : ''];
    if (r.multi > 1 && kind !== 'building') sz.push(`같은 날 ${r.multi}개 호실 일괄 거래(금액은 신고된 그대로)`);
    /* 통건물은 연면적 3.3㎡당도 함께(7회차 qb09-2 '연면적 3.3㎡당 기준' — 계산기로 나누다 '12억 ÷ 6억 7천 = 1.8평'으로 잘못 계산) */
    const st = r.st ? `가까운 역 ${r.st.n}역 약 ${num(Math.round(r.st.m / 10) * 10)}m(추정 위치 기준 직선)` : '';
    return [where, [r.use, r.lu ? `용도지역 ${r.lu}` : ''].filter(Boolean).join(' · '), sz.filter(Boolean).join(' · '), won(r.amt) + (r.ppy ? ` (${KINDS[kind].unit} ${won(r.ppy)}${kind === 'building' && r.ba > 0 && r.amt > 0 ? ` · 연면적 3.3㎡당 ${won(Math.round(r.amt * (400 / 121) / r.ba))}` : ''})` : ''), `${ymd8(r.dt)} 계약${r.by ? ` · ${r.by}년 준공` : ''}${r.direct ? ' · 직거래' : ''}`, st, r.why || ''].filter(Boolean).join(' — ');
  }

  /* 오피스텔 순위 한 줄: 실제 가장 최근 계약(날짜·전용·금액·층)을 먼저, 시세 어림(대표 전용 × 최근 3개월 ㎡당 가운데값)은 기준과 함께 뒤에 */
  function offiLine(r) {
    if (r.one) return `${r.g} ${r.d} ${r.n || mj(r.j)} — 전용 ${sq(r.a)}㎡${r.lt.fl != null && r.lt.fl !== '' ? ` · ${r.lt.fl}층` : ''} ${won(r.amt)} (전용 3.3㎡당 ${won(r.ppy)}) — ${ymd8(r.dt)} 계약${r.by ? ` · ${r.by}년 준공` : ''}`;
    const L = r.lt, est = `시세 어림 약 ${won(r.amt)}(대표 전용 ${sq(r.a)}㎡ × ${ymKo(r.dt)}까지 3개월 전용 3.3㎡당 가운데값 ${won(r.ppy)})`;
    return `${r.g} ${r.d} ${r.n || mj(r.j)} — ${L ? `가장 최근 계약 ${ymd8(L.date)} 전용 ${sq(L.a)}㎡ ${won(L.amt)}${L.fl != null && L.fl !== '' ? `(${L.fl}층)` : ''} · ` : ''}${est}${r.by ? ` · ${r.by}년 준공` : ''}`;
  }
  function offiRows(doc, gname, from) {
    const hm = String(doc.hm || ''), to = String(doc.to || ''), rows = [];
    /* 기간을 말하면 시세 어림이 아니라 그 기간의 실제 계약으로 */
    if (doc.per) { (doc.units || []).forEach(u => (Array.isArray(u.t) ? u.t : []).forEach(t => { if (!Array.isArray(t) || !(+t[3] > 0) || !(+t[1] > 0) || String(t[0]) < doc.per.f || String(t[0]) > doc.per.t) return;
      rows.push({ g: gname, d: u.d, j: u.j || '', n: u.n || '', a: +t[1], amt: +t[3], ppy: +t[3] / +t[1] * PY, dt: String(t[0]), by: +u.by || 0, lt: { date: String(t[0]), a: +t[1], amt: +t[3], fl: t[2] }, old: 0, one: 1 }); })); return { rows }; }
    if (!hm || !to) return { rows };
    (doc.units || []).forEach(u => {
      const s = Array.isArray(u.s) ? u.s : null; if (!s || s.length < 2 || !(+u.a > 0)) return;
      for (let k = s.length - 1; k >= 1; k--) {
        const v = +s[k]; if (!(v > 0)) continue;
        const ym = ymAdd(hm, s[0] + k - 1); if (ym < ymAdd(to, -11)) break;   // 최근 1년 안 값(3개월 밖은 old — 3개월 안 후보가 3곳 미만일 때만 씀, 대표 12/26 09:38 '거래가 적은 곳은 기간을 넓혀')
        /* 이 단지의 실제 가장 최근 계약(대표 12/26 09:38 — 답 첫 줄 '전용 41.6㎡ 약 2억 원(2026년 11월 시세)'과 거래 표 '35.32㎡ 1억 7,000만 원(2026.09.14)'이 달라 보이던 것):
           첫 값은 실제 계약(날짜·면적·금액), ㎡당 시세 어림은 기준을 밝혀 뒤에 */
        const T = (Array.isArray(u.t) ? u.t : []).filter(x => Array.isArray(x) && +x[3] > 0).sort((x, y) => String(y[0]).localeCompare(String(x[0]))), t0 = T[0];
        rows.push({ g: gname, d: u.d, j: u.j || '', n: u.n || '', a: +u.a, amt: Math.round(v * u.a / 100) * 100, ppy: v * PY, dt: ym, by: +u.by || 0,
          lt: t0 ? { date: String(t0[0]), a: +t0[1] || 0, amt: +t0[3], fl: t0[2] } : null, old: ym < ymAdd(to, -2) ? 1 : 0 });
        break;
      }
    });
    return { rows };
  }
  function villaRows(doc, gname, from) {
    const rows = [];
    (doc.b || []).forEach(b => { if (!(+b.p > 0) || String(b.dt || '').slice(0, 6) < from) return; rows.push({ g: gname, d: b.d, j: b.j || '', n: b.n || '', t: b.t || '', a: +b.a || 0, l: +b.l || 0, amt: +b.p, ppy: +b.pp || 0, dt: String(b.dt), by: +b.y || 0 }); });
    return { rows };
  }
  function houseRows(doc, gname, from) {
    const rows = [];
    (Array.isArray(doc.ta) ? doc.ta : doc.rt || []).forEach(t => { if (!Array.isArray(t) || !(+t[7] > 0) || String(t[0]).slice(0, 6) < from) return; rows.push({ g: gname, d: t[1], t: t[2] || '', j: String(t[3] || ''), ba: +t[4] || 0, la: +t[5] || 0, by: +t[6] || 0, amt: +t[7], dt: String(t[0]), how: t[8] || '', ppy: +t[5] >= 33 ? +t[7] / +t[5] * PY : 0 }); });
    return { rows, n: (Array.isArray(doc.ta) ? doc.ta : doc.rt || []).length, part: !Array.isArray(doc.ta) };   // ta(엔진 #505) = 최근 2년 매매 전부 · 없으면 최근 30건 목록(일부)
  }
  function landRows(doc, gname, jimok) {
    const rows = [];
    /* 공용 landRecent 결과(assistant-tools 가 원자료로 계산해 넣음 — 지도 땅 카드와 같은 값): 최근 3개월(적으면 1년) 동별 3.3㎡당. 값 없는 동(1년 3건 미만)은 따로 */
    if (doc.lr && Array.isArray(doc.lr.rows)) { const none = [];
      doc.lr.rows.forEach(r => { if (jimok && r.jimok && r.jimok !== jimok) return; if (r.v == null) { none.push(r.dong); return; }
        rows.push({ g: gname, d: r.dong, n: r.n, med: r.v * 10000 / PY, ppy: r.v, lr: 1, label: r.label, span: doc.lrSpan ? doc.lrSpan(r.lead) : '', why: r.why || '' }); });
      return { rows, none, end: doc.lr.end, lr: 1 }; }
    Object.keys(doc.e || {}).forEach(d => {
      const pj = ((doc.e[d] || {}).pj || {})[jimok];
      if (!Array.isArray(pj) || !(+pj[0] >= 3) || !(+pj[2] > 0)) return;   // 가운데값에 쓴 거래 3건 이상만(pjv 2 = 지분 거래 포함 수, 그 전 = 일반 거래 수)
      rows.push({ g: gname, d, n: +pj[0], sh: (doc.pjv >= 2 ? +pj[5] : 0) || 0, q1: +pj[1] || 0, med: +pj[2], q3: +pj[3] || 0, p90: +pj[4] || 0, ppy: +pj[2] * PY / 10000 });
    });
    return { rows, from: doc.pfrom || '', to: doc.to || '', pjv: doc.pjv || 1 };
  }

  /** 상권 임대동향(comm/{구}.json rone — 한국부동산원 R-ONE): 상권·유형별 소득수익률(분기·연)·임대료(천 원/㎡)·공실률 — 최근 2년 안 값만. '그중 임대수익률이 가장 높은 곳'(대표 7문) */
  const RTYPES = ['중대형상가', '소규모상가', '집합상가', '오피스'];
  function rentRows(doc, gname, to) {
    const rows = [], lim = to ? ymAdd(to, -24) : '000000';
    (doc.rone || []).forEach(r => {
      if (!Array.isArray(r) || !r[2] || typeof r[2] !== 'object') return;
      const nm = String(r[0] || '').split('>').slice(1).join(' ').trim() || String(r[0] || '');
      RTYPES.forEach(T => {
        const inc = r[2][T + '|inc'], rent = r[2][T + '|rent'], vac = r[2][T + '|vac'], inv = r[2][T + '|inv'];
        const at = [inc, rent, vac].filter(Array.isArray).map(x => String(x[1])).sort().pop() || '';
        if (!at || at < lim) return;
        const fresh = x => Array.isArray(x) && String(x[1]) >= lim ? x : null;
        const I = fresh(inc), R = fresh(rent), V = fresh(vac), N = fresh(inv);
        if (!I && !R) return;
        rows.push({ g: gname, d: nm, t: T, incQ: I ? +I[0] : null, incY: I && I[4] != null ? +I[4] : null, invY: N && N[4] != null ? +N[4] : null, rent: R ? +R[0] : null, vac: V ? +V[0] : null, q: (I || R || V)[3] || '', amt: 0 });
      });
    });
    return { rows };
  }
  /** 전세 시세(rent/{구}·rent/v/{구}·rent/o/{구} units — 월별 3개월 중간 전세 보증금 J): 최근 3개월 안 값만. '전세 9억과 비슷한 다른 단지'(대표 7문 — 가격 종류 섞지 않기, 코디네이터 12/12) */
  function jeonseRows(doc, gname, sub) {
    const rows = [], m0 = String(doc.m0 || ''), to = String(doc.to || '');
    if (!m0 || !to) return { rows };
    (doc.units || []).forEach(u => {
      const J = Array.isArray(u) ? u[7] : null; if (!Array.isArray(J) || J.length < 2) return;
      for (let k = J.length - 1; k >= 1; k--) { const v = +J[k]; if (!(v > 0)) continue; const ym = ymAdd(m0, J[0] + k - 1); if (ym < ymAdd(to, -2)) break;
        rows.push({ g: gname, d: u[0], n: u[1] || '', band: u[2] || '', a: +u[4] || 0, amt: v, dt: ym, cnt: +u[5] || 0, sub }); break; }
    });
    return { rows };
  }
  const NOTE_HEAD = '참고 — 이런 거래도 있었어요';
  const ppmTxt = v => v >= 10 ? won(v) : `${(Math.round(v * 10) / 10).toLocaleString('ko-KR')}만 원`;
  /** 이상 거래·지분 거래 → 참고 줄(최대 3) — 어떤 거래일 가능성이 있는지 쉬운 말로 */
  function noteRows(cand, allRows, kind, metric) {
    const big = {};   // 같은 날·같은 동·같은(가린) 지번의 가장 큰 거래
    allRows.forEach(r => { if (!r.j) return; const k = [String(r.dt).slice(0, 8), r.g, r.d, r.j].join('|'); if (!big[k] || r.amt > big[k]) big[k] = r.amt; });
    const lo = metric === 'lo';
    const list = cand.filter(r => r.amt > 0 && (lo ? (r.share || !r._hi) : (!r.share && (r._hi || false)))).sort((a, b) => lo ? a.amt - b.amt : metric === 'pp' ? (b._p || 0) - (a._p || 0) : b.amt - a.amt).slice(0, 3);
    const per = kind === 'building' || kind === 'house' ? '대지 3.3㎡당' : kind === 'villa' || kind === 'offi' ? '전용 3.3㎡당' : '3.3㎡당';   // 대표 12/26 13:03 3.3㎡당
    return list.map(r => {
      const where = `${r.g} ${r.d}${r.n && typeof r.n === 'string' ? ' ' + r.n : SHOWJ(kind) && r.j ? ' ' + mj(r.j) : ''}`.trim();
      const sz = [r.la ? `대지 ${sq(r.la)}㎡` : '', r.ba ? `${kind === 'shop' ? '전용' : '건물'} ${sq(r.ba)}㎡` : '', r.a ? `전용 ${sq(r.a)}㎡` : ''].filter(Boolean).join(' · ');
      const when = r.dt ? `${String(r.dt).length >= 8 ? ymd8(r.dt) : ymKo(r.dt)} 계약` : '';
      const bk = r.j ? big[[String(r.dt).slice(0, 8), r.g, r.d, r.j].join('|')] : 0;
      let why;
      if (r.share) why = '지분 거래예요 — 건물·땅 전체가 아니라 일부 지분만 사고판 값이라 전체 시세로 보면 안 돼요.';
      else if (r._hi) why = `${per} ${ppmTxt(r._p * PY)} — 같은 구 같은 용도 보통 값(${per} ${ppmTxt(r._m * PY)})의 약 ${Math.round(r._p / r._m)}배예요. 여러 필지를 한꺼번에 산 거래이거나 특수한 용도, 신고 입력 오류일 수 있어요.`;
      else {
        const pct = r._p > 0 && r._m > 0 ? r._p / r._m * 100 : 0;
        why = r._p > 0 && r._m > 0 ? `${per} ${ppmTxt(r._p * PY)} — 같은 구 같은 용도 보통 값(${per} ${ppmTxt(r._m * PY)})의 ${pct < 1 ? '1%도 안 돼' : `약 ${Math.round(pct)}%라`} 정상 거래로 보기 어려워요.`
          : `금액이 같은 구 같은 용도 보통 거래가(${won(r._ma || 0)})의 5%도 안 돼 정상 거래로 보기 어려워요.`;
        why += bk && bk >= r.amt * 10 ? ` 같은 날 같은 지번에 ${won(bk)} 거래가 함께 신고돼 있어, 여러 필지·건물을 묶어 판 거래의 일부일 가능성이 커요.` : ' 신고 입력 오류이거나 가족 간 거래 같은 특수한 거래일 수 있어요.';
      }
      return `${where}${sz ? ` (${sz})` : ''} ${won(r.amt)}${when ? ` · ${when}` : ''} — ${why}`;
    });
  }
  /* 투자 검토 후보(metric value — 대표 12/26 '20억~100억 꼬마빌딩 투자가치 순위'는 거절하지 않되, #612 ChatGPT P0 12/26: 검증 안 된 종합 점수·투자 추천 순위는 1차에 공개하지 않음):
     순서는 밝힌 기준 하나(대지 3.3㎡당 낮은 순 — 같은 조건 후보 가운데값 대비 가격 수준) · 줄마다 객관적 현황(가격 수준·대지 대비 건물 면적·준공 연수·가까운 역·용도지역)과 확인할 점 */
  const VALUE_BASIS = '투자 검토 후보는 대지 3.3㎡당 값이 낮은 순서예요(같은 조건 후보 거래의 가운데값과 비교) — 종합 점수나 투자 추천 순위가 아니고, 줄마다 객관적 현황(가격 수준·대지 대비 건물 면적·준공 연수·가까운 역·용도지역)과 확인할 점을 적었어요. 임대수익·공실·건물 상태는 자료에 없어 임대료·공실·등기부·건축물대장으로 확인해야 하고, 거래된 건물은 지금 나와 있는 매물이 아니에요.';
  function reviewFacts(rows, o) {
    const pps = rows.map(r => r.ppy).filter(v => v > 0), med = medOf(pps), Y = +String(o.today || new Date(Date.now() + 9 * 3600e3).toISOString()).slice(0, 4) || 2026;
    rows.forEach(r => {
      const f = [], chk = [];
      if (r.ppy > 0 && med > 0) { const d = Math.round((r.ppy / med - 1) * 100); f.push(`대지 3.3㎡당 ${won(r.ppy)}(후보 가운데값 ${won(med)}보다 ${Math.abs(d)}% ${d <= 0 ? '낮음' : '높음'})`); }
      if (r.la > 0 && r.ba > 0) f.push(`대지 대비 건물 면적 ${(Math.round(r.ba / r.la * 100) / 100).toFixed(2)}배`);
      if (r.by > 1900) { f.push(`${r.by}년 준공(${Y - r.by}년 차)`); if (Y - r.by >= 30) chk.push('준공 30년 넘음 — 수선비·안전 점검'); } else chk.push('준공 연도 자료 없음');
      if (r.st) f.push(`${r.st.n}역 약 ${num(Math.round(r.st.m / 10) * 10)}m`);   // 역 자료가 없는 줄은 말하지 않음(줄마다 같은 말이 반복되던 것 — 운영 12/26)
      if (/주거/.test(r.lu || '')) chk.push(`${r.lu} — 용도·증축 제한 확인`);
      r.why = `현황: ${f.join(' · ')}${chk.length ? ` / 확인할 점: ${chk.join(' · ')}` : ''}`;
    });
  }
  /** docs: [{ code, name(구 이름), doc }] · o: { kind, metric hi|pp|lo, n, off, dong, jimok } → { rows, lines, head, basis, asOf, total, note } */
  function rank(docs, o) {
    const o0 = o;   // 사용자·도구가 준 그대로(꼬마빌딩 기준을 넓힐 때 다시 씀)
    const kind = KINDS[o.kind] ? o.kind : 'building', K = KINDS[kind], metric = /^(hi|pp|lo|pplo)$/.test(o.metric || '') || (o.metric === 'value' && kind === 'building') ? o.metric : o.metric === 'value' && kind !== 'rent' && kind !== 'jeonse' ? 'pplo' : 'hi',   /* 건물 밖 '투자 검토'는 3.3㎡당 낮은 순(밝힌 기준 하나) */ n = Math.max(1, Math.min(10, o.n || 5)), off = Math.max(0, o.off || 0);
    /* 마지막 달: 자료의 to(없으면 — 빌라 구 파일 — 가장 늦은 계약일의 달). 빌라 1년 창이 꺼져 2024년 거래가 1위로 나오던 것(12/12 실제 화면 시험) */
    const to = docs.map(x => String((x.doc || {}).to || '')).filter(Boolean).sort().pop() || docs.map(x => ((x.doc || {}).b || []).map(b => String(b.dt || '').slice(0, 6)).sort().pop() || '').filter(Boolean).sort().pop() || '';
    const P = o.period ? periodRange(o.period, to) : null;   // 물어본 기간(없으면 최근 1년)
    const from = P ? P.from : to ? ymAdd(to, -11) : '000000', till = P ? P.till : '999999', inPer = d => String(d).slice(0, 6) <= till && (!P || !P.f || String(d).length < 8 || (String(d) >= P.f && String(d) <= P.t));
    let rows = [], oldest = '', notes = [], shares = [], indOut = 0;
    const jimok = o.jimok || '대';
    docs.forEach(x => {
      const doc = x.doc || {};
      const R = kind === 'jeonse' ? jeonseRows(doc, x.name, x.sub || '') : kind === 'rent' ? rentRows(doc, x.name, to) : K.f === 'comm' ? commRows(doc, kind, x.name, from) : kind === 'offi' ? offiRows(doc, x.name, from) : kind === 'villa' ? villaRows(doc, x.name, from) : kind === 'house' ? houseRows(doc, x.name, from) : landRows(doc, x.name, jimok);
      rows = rows.concat(P && kind !== 'land' && kind !== 'rent' && kind !== 'jeonse' ? R.rows.filter(r => !r.dt || inPer(r.dt)) : R.rows);
      if (R.indOut) indOut += R.indOut;
      if (R.oldest && (!oldest || R.oldest > oldest)) oldest = R.oldest;   // 가장 늦게 시작하는 구 기준(모든 구가 덮는 기간)
      if (R.shares) shares = shares.concat(P ? R.shares.filter(r => !r.dt || inPer(r.dt)) : R.shares);
    });
    const allRows = rows.concat(shares);   // 같은 날·같은 지번 큰 거래 찾기(묶음 거래 일부인지)
    let odd = [];
    if (kind !== 'land' && kind !== 'rent' && kind !== 'jeonse') { const D2 = dropOdd(rows, kind); rows = D2.keep; odd = D2.out; }
    let KR = null, rowsK = null; if (o.kkoma && kind === 'building') { rows = rows.filter(r => !KKOMA.noUse.test(r.use || '') && !((r.ba > 0 ? r.ba : r.tot) > 0 && (r.ba > 0 ? r.ba : r.tot) < KKOMA.minGfa)); rowsK = rows; KR = kkomaRange(rows, o); o = Object.assign({}, o, { pMin: KR.pMin, pMax: KR.pMax, gMax: KR.gMax }); }   // 꼬마빌딩: 지역 규칙으로 금액·규모(사용자 값 우선)
    if (o.pMin || o.pMax) rows = rows.filter(r => kind === 'land' || ((!o.pMin || r.amt >= o.pMin) && (!o.pMax || r.amt <= o.pMax)));
    /* 연면적 상한(꼬마빌딩 잠정 기준 3,000㎡ 미만 — 운영 v2 12/26 '중구 꼬마빌딩 순위'에 연면적 5만 9천㎡ 6,974억 건물이 1위): 건물(연면적) 신고 면적 기준, 없으면 건축물대장 추정 연면적 */
    let gOut = 0; if (o.gMax && kind === 'building') { const n0 = rows.length; rows = rows.filter(r => { const g = r.ba > 0 ? r.ba : r.tot; return !(g >= o.gMax); }); gOut = n0 - rows.length; }
    /* 꼬마빌딩 후보가 적으면(사용자가 금액·면적을 말하지 않았을 때만) 한 번 넓힘 — 넓힌 범위·이유를 기준에 */
    if (KR && rowsK && !KR.user && !o0.gMax && rows.length < Math.min(KKOMA.want, n)) { const K2 = kkomaRange(rowsK, Object.assign({}, o0), true), n1 = rows.length;
      const R2 = rowsK.filter(r => (!K2.pMin || r.amt >= K2.pMin) && (!K2.pMax || r.amt <= K2.pMax) && !((r.ba > 0 ? r.ba : r.tot) >= K2.gMax));
      if (R2.length > n1) { rows = R2; gOut = rowsK.filter(r => (!K2.pMin || r.amt >= K2.pMin) && (!K2.pMax || r.amt <= K2.pMax)).length - R2.length; K2.said += ` — 처음 범위(${KR.pMax ? won(KR.pMin) + '~' + won(KR.pMax) + ' · ' : ''}연면적 ${num(KR.gMax)}㎡ 미만) 후보가 ${n1}건뿐이라 넓혔어요`; KR = K2; o = Object.assign({}, o, { pMin: K2.pMin, pMax: K2.pMax, gMax: K2.gMax }); } }   // 비슷한 가격대(만 원) — '주변에 비슷한 가격의 다른 부동산'
    if (kind === 'rent') { const seen = new Set(); rows = rows.filter(r => { const k = r.d + '|' + r.t; if (seen.has(k)) return false; seen.add(k); return true; }); }   // 같은 상권이 여러 구 파일에 실림
    const DNS = String(o.dong || '').split(',').map(x => x.replace(/\s/g, '').replace(/동$/, '')).filter(Boolean);   // 여러 법정동(행정동을 푼 목록)도
    const inDong = r => { if (!DNS.length) return true; const d = String(r.d || '').replace(/\s/g, ''); return DNS.some(dn => d.indexOf(dn) === 0); };
    if (DNS.length) rows = rows.filter(r => { const d = String(r.d || '').replace(/\s/g, ''); return DNS.some(dn => kind === 'rent' ? d.indexOf(dn) >= 0 : d.indexOf(dn) === 0); });
    let offiWide = false;
    if (kind === 'offi') { const r3 = rows.filter(r => !r.old); if (r3.length >= 3 || r3.length === rows.length) rows = r3; else offiWide = true; }
    const total = rows.length;
    /* 가까운 역(공개 역 자료 poi st [이름, 경도, 위도, 노선] — 거래 추정 위치에서 직선): 2km 넘으면 쓰지 않음 */
    if (kind === 'building' && Array.isArray(o.stations) && o.stations.length) rows.forEach(r => { if (!r.xy) return; let b = null;
      o.stations.forEach(q => { if (!Array.isArray(q) || !(+q[1]) || !(+q[2])) return; const m = Math.hypot((r.xy[0] - q[1]) * 88200, (r.xy[1] - q[2]) * 111000); if (!b || m < b.m) b = { n: String(q[0]), m, line: q[3] || '' }; });
      if (b && b.m <= 2000) r.st = b; });
    if (metric === 'value') reviewFacts(rows, o);   // 투자 검토 후보: 줄마다 객관적 현황(r.why)
    const key = metric === 'value' ? (r => r.ppy > 0 ? 1e9 - r.ppy : 0) : kind === 'rent' ? (r => metric === 'pp' ? (r.rent || 0) : metric === 'lo' ? (r.vac != null ? 100 - r.vac : 0) : (r.incY != null ? 1000 + r.incY : r.incQ != null ? 500 + r.incQ : r.rent ? r.rent / 1000 : 0)) : kind === 'land' ? (r => r.med) : metric === 'pp' || metric === 'pplo' ? (r => r.ppy) : (r => r.amt);   // 표시 기준과 같은 칸으로 정렬(총액 = amt · 3.3㎡당 = ppy)
    rows = rows.filter(r => key(r) > 0).sort((a, b) => metric === 'lo' || metric === 'pplo' ? key(a) - key(b) : key(b) - key(a));   // 전체 후보를 정렬한 뒤 자름(아래 pick)
    /* '비슷한 가격'(가운데 값에 가까운 순)은 좁은 가격대(상한 ≤ 하한 × 1.5 — 앞 금액 ±20%)나 o.near 일 때만. '20억~100억 순위'는 넓은 범위 안 높은 순(운영 v2 12/26 — 4위 65억이 1위 60억보다 큰데 '높은 순' 표시) */
    const near = metric !== 'value' && !!o.near && o.pMin && o.pMax && kind !== 'land' && kind !== 'rent';   // '비슷한 가격'을 말했을 때만(o.near) — 사용자가 말한 범위(2억 이상 3억 이하)는 단순 필터(운영 v2 12/26 구미 빌라 — 범위를 가까운 순으로)   // 가격대가 양쪽 다 있으면 '비슷한 가격' — 가운데 값에 가까운 순
    if (near) { const mid = (o.pMin + o.pMax) / 2; rows.sort((a, b) => Math.abs(a.amt - mid) - Math.abs(b.amt - mid)); }
    const pick = rows.slice(off, off + n);
    const place = (o.regionName || '') + (o.dong ? ' ' + String(o.dong).split(',').join('·') : '') + (o.pMin || o.pMax ? ` ${o.pMin ? won(o.pMin) : ''}~${o.pMax ? won(o.pMax) : ''}` : '');
    const what = metric === 'value' ? '투자 검토 후보(대지 3.3㎡당 낮은 순)' : near ? '가격대 가운데에 가까운' : metric === 'lo' ? '거래가 낮은' : metric === 'pplo' ? `${K.unit} 가격 낮은` : metric === 'pp' ? `${K.unit} 가격 높은` : kind === 'land' ? '3.3㎡당 가격 높은' : '거래가 높은';
    const pl = P && kind !== 'rent' && kind !== 'jeonse' ? P.label + ' ' : '';   // 땅도 물어본 기간을 제목에(#784 — 기간 거르기는 도구가 원자료로)
    const head = kind === 'land' ? `${place} ${pl}땅(${jimok}) 3.3㎡당 가격 ${/^(lo|pplo|value)$/.test(metric) ? '낮은' : '높은'} 동 ${pick.length}곳` : `${off ? `(${off + 1}위부터) ` : ''}${place} ${pl}${o.gMax && kind === 'building' ? `꼬마빌딩(연면적 ${num(o.gMax)}㎡ 미만) ` : ''}${K.t} ${what} 거래 ${pick.length}건`;
    let lines, basis, asOf;
    if (kind === 'rent') {
      const h2 = `${place} 상권 ${metric === 'pp' ? '임대료 높은' : metric === 'lo' ? '공실률 낮은' : '임대수익률(소득수익률) 높은'} 곳 ${pick.length}곳`;
      lines = pick.map((r, i) => `${off + i + 1}. ${r.d} ${r.t} — ` + [r.incY != null ? `소득수익률 연 ${r.incY.toFixed(2)}%` : r.incQ != null ? `소득수익률 분기 ${r.incQ.toFixed(2)}%` : '', r.invY != null ? `투자수익률 연 ${r.invY.toFixed(2)}%` : '', r.rent != null ? `임대료 3.3㎡당 월 ${(Math.round(r.rent * 1000 * 3.3058 / 100) * 100).toLocaleString('ko-KR')}원(㎡당 ${Math.round(r.rent * 1000).toLocaleString('ko-KR')}원, 공식 기준)` : '', r.vac != null ? `공실률 ${r.vac.toFixed(1)}%` : '', r.rent != null ? `예: 전용 66㎡(20평)면 월 임대료 약 ${won(Math.round(r.rent * 66 / 10))}` : ''].filter(Boolean).join(' · ') + (r.q ? ` (${r.q})` : ''));
      basis = '한국부동산원 상업용부동산 임대동향조사(R-ONE)의 상권 평균이에요(최근 2년 안 발표값). 개별 건물·호실의 수익률이 아니고, 소득수익률은 임대료 수입 기준(값 상승분 제외)이에요. 수익률 발표가 없는 상권은 임대료·공실률로만 보여 드려요. 월 임대료 예시는 상권 평균 ㎡당 임대료 × 전용 66㎡로 계산한 것이고, 상가는 보통 전세가 아니라 보증금 + 월세로 계약해요.';
      return { kind, metric, head: h2, lines, rows: pick, basis, asOf: pick[0] ? pick[0].q : '', total, src: K.src };
    }
    if (kind === 'jeonse') {
      const SUB = { a: '아파트', v: '빌라', o: '오피스텔' };
      const h2 = `${place} 전세 ${near ? '비슷한' : metric === 'lo' ? '낮은' : '높은'} 곳 ${pick.length}곳`;
      lines = pick.map((r, i) => `${off + i + 1}. ${r.g} ${r.d} ${r.n} (${SUB[r.sub] || ''}${r.band ? ' ' + r.band : ''}${r.a ? ` · 전용 약 ${sq(r.a)}㎡` : ''}) — 전세 약 ${won(r.amt)} (${ymKo(r.dt)} 기준 3개월 중간값${r.cnt ? `, 3년 전세 ${num(r.cnt)}건` : ''})`);
      basis = '국토교통부 전월세 실거래의 전세 보증금(최근 3개월 중간값)이에요. 매매가가 아니라 전세금끼리 비교했어요.';
      return { kind, metric, head: h2, lines, rows: pick, basis, asOf: pick[0] ? ymKo(pick[0].dt) : '', total, src: K.src };
    }
    if (kind === 'land' && docs.some(x => x.doc && x.doc.lr)) {
      const end = docs.map(x => +((x.doc && x.doc.lr && x.doc.lr.end) || 0)).sort((p, q) => q - p)[0] || 0;
      const none = [].concat(...docs.map(x => x.doc && x.doc.lr ? x.doc.lr.rows.filter(r => r.v == null && (!jimok || !r.jimok || r.jimok === jimok)).map(r => `${x.name} ${r.dong}`) : [])).filter(z => !o.dong || z.indexOf(String(o.dong).replace(/\s/g, '')) >= 0);
      const asked = docs.some(x => x.doc && x.doc.lr && x.doc.lr.asked), fewT = `${asked ? '물어보신 기간' : '최근 1년'} 거래 3건 미만`;
      lines = pick.map((r, i) => `${off + i + 1}. ${r.g} ${r.d} — 3.3㎡당 ${won(r.ppy)} · ${r.label} ${r.span} ${r.n}건${r.n < 5 ? ' — 건수가 적어 참고용' : ''}${r.why ? ` (${r.why})` : ''}`);
      basis = `지목 '${jimok}' 땅의 읍·면·동별 3.3㎡당 실거래 가운데값이에요. ${asked ? `물어보신 기간(${P ? P.label : ''}) 거래 전체로 낸 값(3건 이상)` : `시·군·구 마지막 계약일${end ? `(${ymd8(String(end))})` : ''}까지 최근 3개월 거래가 5건 이상이면 최근 3개월, 아니면 최근 1년(3건 이상) 값`} — 지분 거래도 산 몫의 면적으로 넣었어요(지도 땅 카드와 같은 계산).${none.length ? ` ${fewT}이라 값을 내지 않은 곳: ${none.slice(0, 8).join('·')}${none.length > 8 ? ` 외 ${none.length - 8}곳` : ''}.` : ''} 땅은 필지마다 값 차이가 커요.`;
      asOf = end ? `${ymd8(String(end))} 계약까지(국토교통부 토지 실거래)` : '';
      if (none.length) notes.push(`${fewT}: ${none.slice(0, 8).join('·')}`);
    } else if (kind === 'land') {
      const D = docs[0] && docs[0].doc || {};
      lines = pick.map((r, i) => `${off + i + 1}. ${r.g} ${r.d} — 3.3㎡당 가운데 ${won(r.ppy)}(㎡당 ${won(r.med / 10000)})${r.p90 ? ` · 비싼 쪽 10% 경계 3.3㎡당 ${won(r.p90 * PY / 10000)}` : ''} · ${(D.pjv >= 2) ? `거래 ${r.n}건${r.sh ? `(지분 ${r.sh}건 포함)` : ''}` : `일반 거래 ${r.n}건`}${r.n < 5 ? ` · ${r.n}건 기준이라 참고용이에요` : ''}`);
      basis = `참고 흐름(최근 시세 아님 — 원자료를 받지 못해 3년 묶음 값으로 보여 드려요): 지목 '${jimok}' 땅의 동별 3.3㎡당 거래가 분포예요(최근 3년 묶음${D.pfrom ? ` ${ymKo(D.pfrom)}~${ymKo(D.to)}` : ''}, ${(D.pjv >= 2) ? '지분 거래도 산 몫의 면적으로 넣음, 거래 3건 이상인 동만' : '지분 거래 제외, 일반 거래 3건 이상인 동만'}). 땅은 필지마다 값 차이가 커서 한 필지 최고가 대신 동별 가운데 값으로 비교해요.${P ? ` 땅 값은 이 36개월 묶음으로만 있어 물어보신 기간(${P.label})만 따로 나눠 보지는 못했어요.` : ''} 특정 필지는 주소로 개별공시지가를 확인할 수 있어요.`;
      asOf = D.to ? `참고 흐름 ${D.pfrom ? ymKo(D.pfrom) + '~' : ''}${ymKo(D.to)} 계약(최근 3년 묶음 — 최근 시세 아님)` : '';   // 표 제목·출처에 달 하나('2026년 11월')만 쓰면 본문 기간과 기준 달이 둘로 보이던 것(12/26 홍천 토지)
    } else {
      lines = pick.map((r, i) => `${off + i + 1}. ` + (K.f === 'comm' ? commLine(r, kind) : kind === 'offi' ? offiLine(r)
        : kind === 'villa' ? `${r.g} ${r.d} ${r.n || mj(r.j)}${r.t ? ` (${r.t})` : ''} — 전용 ${sq(r.a)}㎡${r.l ? ` · 대지권 ${sq(r.l)}㎡` : ''} ${won(r.amt)}${r.ppy ? ` (대지지분 3.3㎡당 ${won(r.ppy)})` : ''} — ${ymd8(r.dt)} 계약${r.by ? ` · ${r.by}년 준공` : ''}`
        : `${r.g} ${r.d} ${r.t} — 연면적 ${sq(r.ba)}㎡ · 대지 ${sq(r.la)}㎡ ${won(r.amt)}${r.ppy ? ` (대지 3.3㎡당 ${won(r.ppy)})` : ''} — ${ymd8(r.dt)} 계약${r.by ? ` · ${r.by}년 준공` : ''}`));
      /* 1년 최고가 거래(sum.hi1)는 최근 300건 밖일 수 있어 따로 밝힘(12/12 대표 7문 — '8월 14일 이후'라면서 7월 거래가 1위라 모순으로 채점) */
      const ld0 = rows.map(r => String(r.dt || '')).filter(d => /^\d{8}$/.test(d)).sort().pop();   // 실제 날짜(대표 12/20 — 달이 아니라 마지막 계약일까지)
      const pw = P ? `물어보신 기간 ${P.label}` : `최근 1년(${ymd8(String(from).slice(0, 6) + '01')}~${ld0 ? ymd8(ld0) : ymKo(to)})`;
      const span = K.f === 'comm' || kind === 'house' ? (oldest && oldest.slice(0, 6) > from ? `${pw} 계약 가운데 구마다 최근 신고 ${kind === 'house' ? 30 : 300}건(${ymd8(oldest)} 이후)${K.f === 'comm' && kind !== 'factory' && !P ? '과 1년 최고가 거래' : ''}로` : `${pw} 계약`) : kind === 'offi' && !rows.some(r => r.one) ? `${offiWide ? '최근 3개월 안 후보가 3곳 미만이라 최근 1년 안' : '최근 3개월 안'} 시세(월별 ㎡당 중간값 × 대표 전용면적)와 단지마다 실제 가장 최근 계약${P ? ` — 오피스텔은 최근 3개월 시세만 있어 물어보신 기간(${P.label}) 대신 이 값으로` : ''}` : `${pw} 계약`;
      basis = `${kind === 'building' ? '건물 한 동을 통째로 산 거래만 봤어요(구분상가·사무실 한 칸 거래는 뺐어요). ' : kind === 'shop' ? '상가·사무실 한 칸(구분 호실) 거래만 봤어요. ' : ''}${o.regionName && K.f === 'comm' ? `${o.regionName}${o.dong ? ' ' + o.dong : ''} 전체 ` : ''}${span} ${K.src}로 비교했어요.${K.f === 'comm' ? ' 지분 거래는 뺐고, 지번은 국토교통부 공개 그대로(일부 가림)예요.' : ''} 매물 호가가 아니라 신고된 거래가예요.`;
      asOf = to ? ymKo(to) : '';
      /* 기준은 달 하나('2026년 11월')가 아니라 실제 계약 날짜까지(대표 12/20 반복 지적 · 12/26 운영 v2 '정읍 단독 2억 5천 이하' 표 제목 '(2026년 11월)'): 본 거래 가운데 가장 최근 계약일 */
      { const ld = rows.map(r => String(r.dt || '')).filter(d => /^\d{8}$/.test(d)).sort().pop(); if (ld && kind !== 'offi') asOf = `${P ? P.label : '최근 1년'} ${ymd8((P && P.f) || String(from).slice(0, 6) + '01')}~${ymd8(ld)} 계약`; }
      /* 오피스텔: 기준일은 실제 가장 최근 계약일(자료 달이 아니라 — '2026년 11월 기준'인데 마지막 계약이 9.14이던 것) */
      if (kind === 'offi') { const ld = pick.map(r => r.lt && r.lt.date).filter(Boolean).sort().pop(); if (ld) asOf = `${ymd8(ld)} 계약까지(자료 ${ymKo(to)})`; }
    }
    /* 참고 칸(대표 12/19 06:58): 이상 거래를 무조건 빼지 말고, 일반 거래 순위를 먼저 보여 준 뒤 '이런 거래도 있었어요'로 이유와 함께 — 순위·첫 답으로는 쓰지 않음 */
    /* 참고는 순위 끝과 같은 쪽 거래만: 낮은 순이면 일반 1위보다 싼 거래, 높은 순이면 일반 마지막보다 비싼 거래(70억 지분 거래가 '가장 싼' 참고로 나오지 않게) */
    const a0 = pick.length ? pick[0].amt : Infinity, aN = pick.length ? pick[pick.length - 1].amt : 0;
    const NT = noteRows(odd.concat(shares).filter(inDong).filter(r => metric === 'lo' ? r.amt < a0 : metric === 'hi' ? r.amt > aN : true), allRows, kind, metric);
    if (kind === 'building') basis += ' 거래된 건물은 지금 나와 있는 매물이 아니에요.';
    if (gOut) basis += ` 연면적 ${num(o.gMax)}㎡ 이상 건물 거래 ${gOut}건은 꼬마빌딩 기준 밖이라 뺐어요.`;
    if (indOut && (kind === 'building' || kind === 'shop')) basis += ` 공장·창고 용도 거래 ${indOut}건은 ${kind === 'building' ? '통건물' : '상가'}이 아니라 뺐어요(공장·창고는 따로 물어보시면 보여 드려요).`;
    if (metric === 'value') basis += ' ' + VALUE_BASIS;
    if (kind === 'building' && pick.some(r => r.st)) basis += ' 가까운 역 거리는 국토교통부가 지번을 가린 거래의 추정 위치(공개 자료 면적·연도·용도로 찾은 위치)에서 잰 직선거리예요.';
    if (odd.length || NT.length) basis += ` 같은 구·같은 용도의 보통 3.3㎡당 값보다 10배 넘게 싸거나 비싸게 신고된 거래${shares.length ? '와 지분만 판 거래' : ''}는 일반 거래로 보기 어려워 순위에서는 빼고${NT.length ? ", 아래 '참고'에 이유와 함께 따로 적었어요" : ' 셈하지 않았어요'}.`;
    return Object.assign({ kind, metric, near: !!near, gOut, kkoma: KR || undefined, head, lines, rows: pick, basis, asOf, total, src: K.src, odd: odd.length, use: kind === 'rent' && pick.length > 1 ? `상권 ${pick.length}곳 값을 모두 답에 적어요(한 곳만 고르지 않기 — 같은 구 안 상권마다 공실률·임대료가 달라요)` : undefined }, NT.length ? { noteHead: NOTE_HEAD, notes: NT } : {});
  }
  /** 질문 낱말 → 종류(없으면 '') — 시험·화면 안내용 */
  function kindOf(t) {
    t = String(t || '');
    if (/(임대\s*수익|수익률|임대료|공실)/.test(t)) return 'rent';
    if (/공장|창고|물류/.test(t)) return 'factory';
    if (/오피스텔/.test(t)) return 'offi';
    if (/빌라|다세대|연립/.test(t)) return 'villa';
    if (/단독|다가구/.test(t)) return 'house';
    if (/땅|토지|임야|농지|나대지|필지/.test(t) || (/대지(?!\s*지분|권)/.test(t) && !/건물|빌딩|꼬마|상가|아파트|빌라|단독|다가구|오피스텔/.test(t))) return 'land';   // '서울 대지 최저가'·'대지 평당 제일 비싼 곳'(상식 시험 12/18 — 못 읽거나 아파트 순위로 가던 것)
    if (/상가|점포|사무실|호실/.test(t) && !/건물|빌딩/.test(t)) return 'shop';
    if (/건물|빌딩|꼬마|상업용|통건물/.test(t)) return 'building';
    return '';
  }
  const API = { KKOMA, kkomaRange, VALUE_BASIS, KINDS, rank, kindOf, won, dropOdd, mj, SHOWJ, unitLike, periodKey, periodRange, absKey, endDay, covOf, srcOf, fill, sumCov, pool, noneSay, watch, gaps, gapSay };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_NONRES = API;
})(typeof window !== 'undefined' ? window : globalThis);
