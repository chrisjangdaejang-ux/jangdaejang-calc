/* 내 비서 v2 — 사용자가 말한 기간 읽기 한 곳(12/28 ChatGPT HOLD #922 — '최근 석 달'을 못 읽고 직전 24개월을 그대로 쓰던 것)
   읽는 것은 '숫자(아라비아·한글 수사) + 단위(개월·달·년·해·분기·주)'처럼 뜻이 하나인 것만. 조회 기간인 것(최근·지난·…기준·…동안·…거래)과 아닌 것(5년 보유·30년 만기·2년 뒤)을 나눔
   window.JDJ_APERIOD · node require · 시험 tools/v2-r10-failref-test.js */
(function (root) {
  'use strict';
  const NAT = { 한: 1, 두: 2, 석: 3, 서: 3, 세: 3, 넉: 4, 너: 4, 네: 4, 다섯: 5, 닷: 5, 여섯: 6, 엿: 6, 일곱: 7, 여덟: 8, 아홉: 9 }, SINO = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
  const keys = o => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
  const N_NAT = `(?:열|스물|스무)?\\s?(?:${keys(NAT)})|열|스물|스무`, N_SINO = `[이삼]?십[${Object.keys(SINO).join('')}]?|[${Object.keys(SINO).join('')}]`;
  const RX = new RegExp(`(?<![\\d.가-힣])(?:(\\d{1,3})\\s*(개월|달|년|해|분기|주)|(${N_NAT})\\s*(개월|달|해|분기|주)|(${N_SINO})\\s*(개월|년|분기|주)|(반)\\s*(년|해))(?!차|식|생|도(?=\\s|에|$)|납)`, 'g');
  const num = w => { w = w.replace(/\s/g, ''); let m; if (/^\d+$/.test(w)) return +w; if (NAT[w]) return NAT[w]; if ((m = /^(열|스물|스무)(.*)$/.exec(w))) return (m[1] === '열' ? 10 : 20) + (NAT[m[2]] || 0); if ((m = /^([이삼]?)십(.?)$/.exec(w))) return (SINO[m[1]] || 1) * 10 + (SINO[m[2]] || 0); return SINO[w] || 0; };
  const PRE = /(최근|지난|직전|요|근|과거|기간(?:은|을|만)?)\s*$/, NOT = /^\s*(이상|이내|미만|이하)?\s*(된|차|보유|거주|살았|살고|살면|만기|상환|갚|뒤|후|전(?!체|세|월|부)|짜리|약정|고정|이자|신축|준공|입주|에\s*얼마|에\s*한)/;
  const POST = /^\s*(기준|동안|간|치|사이|이내|내(?=\s)|(?:의\s*)?(?:실?거래|시세|통계|추이|흐름|중간값|가운데값|자료|기간)|으로|로(?=\s|$)|만(?=\s|$|[.?!])|(?:은|는|도)?\s*[?？.!]?\s*$|(?:과|와|이랑|하고|,|·)\s*(?:최근\s*)?(?:\d|[가-힣]{1,3}\s*(?:달|개월|년)))/;
  /** 조회 기간(개월) 목록 · 다른 숫자 기간 → { months:[…], other } */
  function read(text) {
    const x = String(text || ''), months = []; let other = false, prevHit = -9, m; RX.lastIndex = 0;
    while ((m = RX.exec(x))) { const w = m[1] || m[3] || m[5] || '', u = m[2] || m[4] || m[6] || m[8], n = m[7] ? 6 : num(w) * (u === '년' || u === '해' ? 12 : u === '분기' ? 3 : 1), mo = u === '주' ? Math.max(1, Math.ceil(num(w) / 4.35)) : n;
      let end = m.index + m[0].length, add = 0; const half = /^\s*반(?=[\s,.?!]|$)/.exec(x.slice(end)); if (half && (u === '년' || u === '해')) { add = 6; end += half[0].length; }
      const before = x.slice(0, m.index), after = x.slice(end), look = !NOT.test(after) && (PRE.test(before) || POST.test(after) || (prevHit >= 0 && m.index - prevHit <= 8));
      if (look && mo + add >= 1 && mo + add <= 120) { if (months.indexOf(mo + add) < 0) months.push(mo + add); prevHit = end; } else other = true; }
    if (!months.length && /(지난|최근|이번|직전)\s*분기/.test(x)) months.push(3);
    if (!months.length && /(지난|최근|이번|직전)\s*반기/.test(x)) months.push(6);
    return { months, other };
  }
  const NAMED = /(올해|작년|지난해|재작년|지난\s*(해|달)|이번\s*달|분기|반기|기간|전부|전체\s*기간|\d{4}\s*년)/;   // 숫자 개월로 못 바꾸는 기간 말
  const NOW = /(요즘|요새|최근|지금|현재|근래|이제)/, AGAIN = /(같은\s*(조건|기간|자료)|동일(한)?\s*(조건|기간|자료)?|그대로|다시|아까|방금|한\s*번\s*더|직전)/, CHANGE = /(말고|바꿔|바꾸|대신)/;
  const said = text => { const r = read(text); return r.months.length > 0 || r.other || NAMED.test(String(text || '')); };
  /** 도구에 넣을 개월 — given: AI 가 넣은 값, same: 직전 조회와 모든 조건이 같은 호출, offered: 이번 턴 계산 실패로 직전 조건을 알려 준 뒤 AI 가 그 조건을 고름
      숫자로 말한 기간 > 이름으로 말한 기간(AI 값, 단 직전 값 그대로면 뺌) > 같은 조건을 다시 달라는 말일 때만 직전 기간 > 비움(기본 기간 규칙) */
  function choose(text, given, same, offered) {
    const t = String(text || ''), r = read(t);
    if (r.months.length) return r.months.indexOf(given) >= 0 ? given : r.months.length === 1 || given == null ? (r.months.length === 1 ? r.months[0] : undefined) : r.months[0];
    if (given == null) return undefined;
    const again = AGAIN.test(t) && !CHANGE.test(t);
    if (same) return !NOW.test(t) && !NAMED.test(t.replace(/(같은|동일한?)\s*기간/g, '')) && (again || offered) ? given : undefined;
    return NAMED.test(t) || r.other ? given : undefined;
  }
  const API = { read, said, choose };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_APERIOD = API;
})(typeof window !== 'undefined' ? window : globalThis);
