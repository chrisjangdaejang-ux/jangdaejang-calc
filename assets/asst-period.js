/* 내 비서 v2 — 사용자가 말한 기간 읽기 한 곳(12/28 ChatGPT HOLD #922 — '최근 석 달'을 못 읽고 직전 24개월을 그대로 쓰던 것)
   읽는 것은 '숫자(아라비아·한글 수사) + 단위(개월·달·년·해·분기·주)'처럼 뜻이 하나인 것만. 조회 기간인 것(최근·지난·…기준·…동안·…거래)과 아닌 것(5년 보유·30년 만기·2년 뒤)을 나눔
   window.JDJ_APERIOD · node require · 시험 tools/v2-r10-failref-test.js · v2-p0-r4-test.js */
(function (root) {
  'use strict';
  /* 뺀 말·바꾼 말·비교 — 이 말이 있으면 화면은 조건을 확정하지 않음(뜻은 AI 가 읽음) */
  const SWAP = /(말고|말구|말아|아니|아닌|대신|제외|빼|않|없|(^|\s)(안|못)\s|보다|바꿔|바꾸|바꿀|이미|방금|아까|봤|됐|비교|각각|또는|혹은|다른|더\s)/;
  const TJ = '(?:은|는|이|가|을|를|의|에|로|으로|만|치|간|좀)?', TN = '(?:국토교통부|실거래가|실거래|거래가|거래량|거래|매매가|매매|전세|월세|전월세|시세|가격|단가|땅값|값|건수|자료|내역|목록|흐름|추이|순위|평균|중간값|가운데값|가운데|대표값|기준|기간|동안|이내|토지|땅|밭|논|대지|임야|잡종지|과수원|농지|공장용지|창고용지|용지|지목|전|답|대|아파트|빌라|다세대|연립|오피스텔|단독주택|단독|다가구|상가|건물|통건물|꼬마빌딩|빌딩|공장|창고|주택|면적|금액|예산|평당|3\\.3㎡당|㎡당|높은|낮은|비싼|싼|순|곳|동|수|최근|총|약)';
  const TV = '(?:알려|보여|찾아|조회해|정리해|뽑아|말해|봐|부탁해|부탁|궁금해|궁금|얼마|얼마야|얼마예요|얼마인지|어때|어떻게|돼|되나|몇|평|몇평|살|있어|있나|있을까|수|좀|줘|주세요|줄래|요|해줘|해)';
  const TOKEN = new RegExp(`^(?:${TN}+${TJ}|${TV}+(?:요|주세요|줘요?|줄래요?|드려요)?|\\d[\\d,.]*(?:억|천|백|만|원|㎡|평|건|개|곳|위|년|개월|달)*(?:이면|으로|로|이하|이상|짜리|면)?|(?![가-힣]*(?:하|으|이|되|지|라|려|르|다)면)[가-힣]{1,6}\\d{0,2}(?:시|군|구|동|읍|면|도|리)${TJ})$`), SIDO = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(시|도)?$/;
  /* 기간 뒤 말에만: 낱말 뜻을 몰라도 보여 주는 꼴을 말하는 것('표로'·'자세하게'·'정리해서')은 기간을 바꾸지 않음 — 체언 + 로/을/를, 동사 이음꼴 …해서/…하게. '적으면·짧아·넓혀줘'처럼 조건·정도·풀이말은 여전히 모르는 말 */
  const FORM = /^(?:[가-힣]{1,6}(?:로|을|를)|[가-힣]{1,4}(?:해서|하게)|다시|그대로|한눈에)$/;
  /** 표현 뒤에 남은 말이 모두 아는 말인지 */
  function tailKnown(tail, args, form) { const rg = [args && args.region, args && args.gu, args && args.dong].filter(x => typeof x === 'string').join(' ').split(/\s+/).filter(Boolean);
    return String(tail).replace(/^(간|치)?(의|은|는|만|으로|로)?(?=\s|[?？!.,]|$)/, ' ').replace(/[?？!.,~()'"‘’“”]/g, ' ').split(/\s+/).filter(Boolean).every(w => TOKEN.test(w) || SIDO.test(w) || (form && FORM.test(w)) || (w.length >= 2 && rg.some(x => x.indexOf(w) === 0))); }
  const NAT = { 한: 1, 두: 2, 석: 3, 서: 3, 세: 3, 넉: 4, 너: 4, 네: 4, 다섯: 5, 닷: 5, 여섯: 6, 엿: 6, 일곱: 7, 여덟: 8, 아홉: 9 }, SINO = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
  const keys = o => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
  const N_NAT = `(?:열|스물|스무)?\\s?(?:${keys(NAT)})|열|스물|스무`, N_SINO = `[이삼]?십[${Object.keys(SINO).join('')}]?|[${Object.keys(SINO).join('')}]`;
  const RX = new RegExp(`(?<![\\d.가-힣])(?:(\\d{1,3})\\s*(개월|달|년|해|분기|주)|(${N_NAT})\\s*(개월|달|해|분기|주)|(${N_SINO})\\s*(개월|년|분기|주)|(반)\\s*(년|해))(?!차|식|생|도(?=\\s|에|$)|납)`, 'g');
  const num = w => { w = w.replace(/\s/g, ''); let m; if (/^\d+$/.test(w)) return +w; if (NAT[w]) return NAT[w]; if ((m = /^(열|스물|스무)(.*)$/.exec(w))) return (m[1] === '열' ? 10 : 20) + (NAT[m[2]] || 0); if ((m = /^([이삼]?)십(.?)$/.exec(w))) return (SINO[m[1]] || 1) * 10 + (SINO[m[2]] || 0); return SINO[w] || 0; };
  const PRE = /(최근|지난|직전|요|근|과거|기간(?:은|을|만)?)\s*$/, NOT = /^\s*(이상|이내|미만|이하)?\s*(된|차|보유|거주|살았|살고|살면|만기|상환|갚|뒤|후|전(?!체|세|월|부)|짜리|약정|고정|이자|신축|준공|입주|단위|간격|마다|에\s*얼마|에\s*한)/;
  const POST = /^\s*(기준|동안|간|치|사이|이내|내(?=\s)|(?:의\s*)?(?:실?거래|시세|통계|추이|흐름|중간값|가운데값|자료|기간)|으로|로(?=\s|$)|만(?=\s|$|[.?!])|(?:은|는|도)?\s*[?？.!]?\s*$|(?:과|와|이랑|하고|,|·)\s*(?:최근\s*)?(?:\d|[가-힣]{1,3}\s*(?:달|개월|년)))/;
  /** 조회 기간(개월) 목록 · 다른 숫자 기간 → { months:[…], other, hits:[{ v, i, end }] } */
  function read(text) {
    const x = String(text || ''), months = [], hits = []; let other = false, prevHit = -9, m; RX.lastIndex = 0;
    while ((m = RX.exec(x))) { const w = m[1] || m[3] || m[5] || '', u = m[2] || m[4] || m[6] || m[8], n = m[7] ? 6 : num(w) * (u === '년' || u === '해' ? 12 : u === '분기' ? 3 : 1), mo = u === '주' ? Math.max(1, Math.ceil(num(w) / 4.35)) : n;
      let end = m.index + m[0].length, add = 0; const half = /^\s*반(?=[\s,.?!]|$)/.exec(x.slice(end)); if (half && (u === '년' || u === '해')) { add = 6; end += half[0].length; }
      /* 'N년 M개월'은 한 기간(1년 6개월 = 18) — 사이에 다른 말이 없을 때만 */
      if (!add && (u === '년' || u === '해')) { const y = new RegExp(`^\\s*(?:(\\d{1,2})|(${N_NAT})|(${N_SINO}))\\s*(개월|달)(?!차|식|납)`).exec(x.slice(end)), ym = y ? num(y[1] || y[2] || y[3]) : 0; if (ym > 0 && ym < 12) { add = ym; end += y[0].length; RX.lastIndex = end; } }
      const before = x.slice(0, m.index), after = x.slice(end), look = !NOT.test(after) && (PRE.test(before) || POST.test(after) || (prevHit >= 0 && m.index - prevHit <= 8));
      if (look && mo + add >= 1 && mo + add <= 120) { if (months.indexOf(mo + add) < 0) months.push(mo + add); hits.push({ v: mo + add, i: m.index, end }); prevHit = end; } else other = true; }
    if (!months.length && (m = /(지난|최근|이번|직전)\s*(분기|반기)/.exec(x))) { const v = m[2] === '분기' ? 3 : 6; months.push(v); hits.push({ v, i: m.index, end: m.index + m[0].length }); }
    return { months, other, hits };
  }
  const NAMED = /(올해|작년|지난해|재작년|지난\s*(해|달)|이번\s*달|분기|반기|기간|전부|전체\s*기간|\d{4}\s*년)/;   // 숫자 개월로 못 바꾸는 기간 말
  const NOW = /(요즘|요새|최근|지금|현재|근래|이제)/, AGAIN = /(같은\s*(조건|기간|자료)|동일(한)?\s*(조건|기간|자료)?|그대로|다시|아까|방금|한\s*번\s*더|직전)/, CHANGE = /(말고|바꿔|바꾸|대신)/;
  /* 기간처럼 보이지만 몇 개월인지 하나로 읽지 못하는 말: '서너 달'·'몇 년'·'이 달' */
  const VAGUE = /(?<![가-힣\d])(?:서너|두서너|두세|너댓|대여섯|몇|수|이|그)\s*(?:개월|달|년|해|주)(?=$|[\s,.?!]|은|는|의|간|동안|치|만|에)/, YEAR = /(올해|작년|지난해|재작년|지난\s*(해|달)|이번\s*(달|해)|상반기|하반기|전체\s*기간|\d{4}\s*년)/;
  const said = text => { const t = String(text || ''), r = read(t); return r.months.length > 0 || r.other || NAMED.test(t) || VAGUE.test(t); };
  /** 이번 말의 조회 기간이 하나로 확실하면 그 개월, 아니면 0 — 정정·부정·비교·범위('2~3년')·다른 기간 말이 섞이면 0(AI 가 읽은 뜻을 따름) */
  function sure(text, args) {
    const t = String(text || ''), r = read(t); if (r.hits.length !== 1 || r.other || SWAP.test(t) || VAGUE.test(t) || YEAR.test(t)) return 0;
    const h = r.hits[0]; return !/\d\s*[~∼〜–-]\s*$/.test(t.slice(0, h.i)) && tailKnown(t.slice(h.end), args, 1) ? h.v : 0; }
  /** 도구에 넣을 개월(기간 판정은 여기 한 곳) — given: AI 가 넣은 값, same: 직전 조회와 모든 조건이 같은 호출, offered: 이번 턴 계산 실패로 직전 조건을 알려 준 뒤 AI 가 그 조건을 고름, args: 도구 인자(지역 이름 확인용)
      ① 말한 기간이 하나로 확실 → 그 값(다르면 고쳐 실행 — 다시 부르게 막지 않음) ② 기간을 말했지만 확실하지 않음(정정·부정·비교·범위) → AI 값 그대로
      ③ 이름으로 말한 기간(작년 등) → AI 값, 단 직전 값 그대로면 뺌 ④ 같은 조건을 다시 달라는 말일 때만 직전 기간 ⑤ 그 밖은 비움(기본 기간 규칙) */
  function choose(text, given, same, offered, args) {
    const t = String(text || ''), s = sure(t, args); if (s) return s;
    const r = read(t), one = r.months.length === 1 && !SWAP.test(t) ? r.months[0] : undefined;
    if (r.months.length) return given == null || (same && one) ? one : given;   // 비웠거나 직전 조건을 그대로 베낀 것이면 말한 기간으로
    if (given == null) return undefined;
    const again = AGAIN.test(t) && !CHANGE.test(t);
    if (same) return !NOW.test(t) && !NAMED.test(t.replace(/(같은|동일한?)\s*기간/g, '')) && (again || offered) ? given : undefined;
    return NAMED.test(t) || VAGUE.test(t) || r.other ? given : undefined;
  }
  const label = n => (n % 12 ? `최근 ${n}개월` : `최근 ${n / 12}년`);
  const API = { read, said, sure, choose, label, tailKnown, SWAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_APERIOD = API;
})(typeof window !== 'undefined' ? window : globalThis);
