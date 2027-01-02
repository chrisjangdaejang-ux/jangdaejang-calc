/* 집예보 '이 매물, 적당한 가격일까요?'(check/) 공용 계산 — 화면(check/index.html)·첫 화면 찾기 칸·중개사 카드·tools/check-test.js 가 같이 쓴다.
   ─────────────────────────────────────────────────────────────
   원칙
   - 붙여 넣은 매물 글은 이 기기 안에서만 읽어요(서버·통계로 보내지 않음). 금액은 주소(URL)에 절대 넣지 않아요.
     다른 화면에서 넘겨줄 때는 단지 키·평형·종류만 주소에, 금액·글은 sessionStorage(이 탭에만) 또는 # 뒤에만.
   - 숫자는 공개 실거래(국토교통부)에서 그대로 모은 값의 중간값·비율·순서뿐이에요. 점수·판정('투자가치 높음' 같은 말)은 만들지 않아요.
   - 금액 단위: 만원. 면적: ㎡(전용). 1평 = 3.3058㎡.
   window.JDJ_CHECK = { parse…, evaluate…, floorFactor…, prefillUrl…, seen… }  · node: module.exports 같은 것 */
(function (root) {
  'use strict';
  var PY = 3.3058;
  var SEEN_KEY = 'jdj_check_seen', SEEN_MAX = 30, HAND_KEY = 'jdj_check_in';
  var MIN_DEALS = 3;                 // 비교에 쓰는 최소 거래 수(이보다 적으면 기간·범위를 넓히고 그렇다고 적어요)

  /* ───────── 작은 도구 ───────── */
  function median(a) {
    var v = (a || []).filter(function (x) { return typeof x === 'number' && isFinite(x); }).sort(function (x, y) { return x - y; }), n = v.length;
    if (!n) return null; return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  }
  function ymAdd(ym, k) { var s = String(ym), t = +s.slice(0, 4) * 12 + (+s.slice(4, 6) - 1) + k; return String(Math.floor(t / 12)) + String(t % 12 + 1).padStart(2, '0'); }
  /* 기간 기준 하나(대표 원칙 12/26): 아파트 비교 기간을 시·군·구 공개 자료 마지막 계약일(toD)부터 거꾸로 — trade-list periodFrom 과 같은 날짜 */
  function periodFromD(to, months) {
    to = String(to || ''); if (!/^\d{8}$/.test(to)) return '';
    var y = +to.slice(0, 4), m = +to.slice(4, 6) - 1, d = +to.slice(6) || 1, eom = new Date(Date.UTC(y, m + 1, 0)).getUTCDate() === d;
    var st = new Date(Date.UTC(y, m - months, 1)), last = new Date(Date.UTC(st.getUTCFullYear(), st.getUTCMonth() + 1, 0)).getUTCDate();
    st.setUTCDate((eom ? last : Math.min(d, last)) + 1);
    return String(st.getUTCFullYear()) + String(st.getUTCMonth() + 1).padStart(2, '0') + String(st.getUTCDate()).padStart(2, '0');
  }
  function ymLabel(ym) { ym = String(ym || ''); return /^\d{8}$/.test(ym) ? ym.slice(0, 4) + '.' + ym.slice(4, 6) + '.' + ym.slice(6, 8) : ym.length >= 6 ? ym.slice(0, 4) + '.' + ym.slice(4, 6) : ''; }   // 8자리(계약일)면 날짜까지
  /** 만원 → '12억 5,000만 원' */
  function won(man) {
    man = Math.round(+man || 0); var neg = man < 0; man = Math.abs(man);
    var e = Math.floor(man / 10000), r = man % 10000;
    var s = (e ? e.toLocaleString('ko-KR') + '억' : '') + (r ? (e ? ' ' : '') + r.toLocaleString('ko-KR') + '만' : '') + ' 원';
    return man ? (neg ? '-' : '') + s : '0원';
  }
  /** 만원 → 짧게 '12.5억' · '9,800만' (점 그림 눈금용) */
  function eok(man) { man = +man || 0; return man >= 10000 ? (Math.round(man / 1000) / 10).toString().replace(/\.0$/, '') + '억' : Math.round(man).toLocaleString('ko-KR') + '만'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pctText(r, d) { if (r == null || !isFinite(r)) return '-'; var v = Math.abs(r * 100); return (d == null ? Math.round(v) : v.toFixed(d)) + '%'; }

  /* ───────── 1) 매물 글 읽기 ───────── */
  /** 금액 글자 → 만원. '12억 5,000' 125000 · '12.5억' 125000 · '12억5천' 125000 · '9억8천500' 98500 · '3천만' 3000
      '8,500만원' 8500 · '1,250,000,000원' 125000 · 단위 없는 숫자: 1억 원(=1억)보다 크면 원, 아니면 만원으로 봐요. 못 읽으면 null */
  function toMan(s) {
    if (s == null) return null;
    var t = String(s).replace(/[,\s]/g, '').replace(/만원$|만$/, function (m) { return m; });
    if (!t) return null;
    var m;
    var restMan = function (r) {                         // 억 뒤의 나머지: '5000' '5000만' '5천' '5천500' '5천만'
      r = String(r || '').replace(/원$/, '').replace(/만$/, '');
      if (!r) return 0;
      var k = /^(\d+)천(\d*)$/.exec(r); if (k) return +k[1] * 1000 + (k[2] ? +k[2] : 0);
      if (/^\d+$/.test(r)) return +r;
      return NaN;
    };
    if ((m = /^(\d+(?:\.\d+)?)억(.*)$/.exec(t))) { var rest = restMan(m[2]); if (isNaN(rest)) return null; return Math.round(+m[1] * 10000 + rest); }
    if ((m = /^(\d+)천(\d*)만?원?$/.exec(t))) return +m[1] * 1000 + (m[2] ? +m[2] : 0);
    if ((m = /^(\d+(?:\.\d+)?)만원?$/.exec(t))) return Math.round(+m[1]);
    if ((m = /^(\d+)원$/.exec(t))) return Math.round(+m[1] / 10000);
    if ((m = /^(\d+(?:\.\d+)?)$/.exec(t))) { var v = +m[1]; return v >= 100000000 ? Math.round(v / 10000) : Math.round(v); }
    return null;
  }
  /* 금액 한 덩어리(정규식 조각) — 뒤에 ㎡·평·층·동·호가 붙은 숫자는 금액으로 보지 않아요 */
  var NUM = '\\d[\\d,]*(?![\\d,])';
  var NOT_UNIT = '(?!\\s*(?:㎡|m²|m2|평|층|차|단지|가(?!격)|동|호|년|%|세대|개|분|km|m\\b))';   // '송천동1가'의 1도 금액 아님(실사용 시험 12/17)
  var MONEY = '(?:' + NUM + '(?:\\.\\d+)?\\s*억(?:\\s*' + NUM + NOT_UNIT + '(?:\\s*천(?:\\s*\\d+' + NOT_UNIT + ')?)?\\s*만?(?:\\s*원)?)?'
    + '|' + NUM + '\\s*천(?:\\s*\\d+' + NOT_UNIT + ')?\\s*만(?:\\s*원)?'
    + '|' + NUM + '(?:\\.\\d+)?\\s*만\\s*원?'
    + '|' + NUM + '\\s*원'
    + '|' + NUM + NOT_UNIT + ')';
  var RE_SALE = new RegExp('(?:매매(?:가|가격|금액)?|매도가|호가|희망가|가격|금액)\\s*[:：]?\\s*(' + MONEY + ')');
  var RE_JEON = new RegExp('전세(?:가|금|보증금)?\\s*[:：]?\\s*(' + MONEY + ')');
  var RE_WOL = new RegExp('(?:월세|반전세|보증부\\s*월세)\\s*[:：]?\\s*(' + MONEY + ')\\s*[/／]\\s*(' + MONEY + ')');
  var RE_WOL2 = new RegExp('보증금\\s*[:：]?\\s*(' + MONEY + ')[\\s,·]*(?:월세|월|차임)\\s*[:：]?\\s*(' + MONEY + ')');
  var RE_ANY = new RegExp('(' + NUM + '(?:\\.\\d+)?\\s*억(?:\\s*' + NUM + NOT_UNIT + '(?:\\s*천(?:\\s*\\d+' + NOT_UNIT + ')?)?\\s*만?(?:\\s*원)?)?|' + NUM + '\\s*천(?:\\s*\\d+' + NOT_UNIT + ')?\\s*만(?:\\s*원)?|' + NUM + '(?:\\.\\d+)?\\s*만\\s*원?|\\d{1,3}(?:,\\d{3}){2,}\\s*원|\\d{8,}\\s*원)');

  /** 가격 → { kind: 'sale'|'jeonse'|'wolse', price(매매·전세 만원), deposit·rent(월세 만원), raw } 또는 null */
  function parsePrice(text) {
    var t = String(text || ''), m;
    if ((m = RE_WOL.exec(t)) || (m = RE_WOL2.exec(t))) {
      var d = toMan(m[1]), r = toMan(m[2]);
      if (d != null && r != null) return { kind: 'wolse', deposit: d, rent: r, raw: m[0].trim() };
    }
    if ((m = RE_JEON.exec(t))) { var j = toMan(m[1]); if (j) return { kind: 'jeonse', price: j, raw: m[0].trim() }; }
    if ((m = RE_SALE.exec(t))) { var p = toMan(m[1]); if (p) return { kind: 'sale', price: p, raw: m[0].trim() }; }
    if ((m = RE_ANY.exec(t))) { var q = toMan(m[1]); if (q) return { kind: /월세/.test(t) ? 'wolse' : 'sale', price: q, raw: m[0].trim(), guess: true }; }
    return null;
  }

  /** 면적 → { excl(전용㎡), supply(공급㎡), py(평 숫자 그대로), basis: 'excl'|'supply'|'py-supply'|'py-excl'|'bare' } 또는 null
      '전용 84.97㎡' · '공급 112㎡' · '112.4/84.97㎡'(큰 값 공급·작은 값 전용) · '34평'(평형 = 보통 공급 기준) · '전용 25.7평' */
  var U = '(㎡|m²|m2|평)';
  /* 평(평형) → 보통 전용면적(대표 12/17 20:43 '34평이면 전용 84·85, 25평이면 59·60'): 아파트 평형은 공급면적이라 전용은 약 75%.
     흔한 전용 크기(59·74·84㎡ 등) 중 가장 가까운 것으로 맞춰요. 오래된 단지는 전용 비율이 더 커서(48평 → 135㎡ 등) 평형 고르기에서 실제 평형으로 다시 맞춰요 */
  var STD_EXCL = [33, 39, 45, 49, 59, 74, 84, 99, 114, 125, 135, 150, 165, 185, 200];
  function pyToExcl(py) {
    py = +py; if (!(py > 0)) return 0;
    var est = py * PY * 0.755;
    if (py < 10 || py > 70) return Math.round(est);
    return STD_EXCL.reduce(function (b, v) { return Math.abs(v - est) < Math.abs(b - est) ? v : b; }, STD_EXCL[0]);
  }
  function parseArea(text) {
    var t = String(text || '').replace(/제곱미터/g, '㎡'), out = {}, m;
    var toM2 = function (v, u) { v = +v; return u === '평' ? Math.round(v * PY * 100) / 100 : v; };
    /* '112.4/84.97㎡'·'공급/전용 112.4/84.97㎡' 처럼 두 숫자를 / 로 붙인 꼴을 먼저(큰 값 공급·작은 값 전용) */
    if ((m = new RegExp('(\\d+(?:\\.\\d+)?)\\s*(?:㎡|m²|m2)?\\s*[/／]\\s*(\\d+(?:\\.\\d+)?)\\s*' + U).exec(t))) {
      var a = toM2(m[1], m[3]), b = toM2(m[2], m[3]), hi = Math.max(a, b), lo = Math.min(a, b);
      if (lo > 0 && hi / lo >= 1.02 && hi / lo <= 2.2) { out.excl = lo; out.supply = hi; out.basis = m[3] === '평' ? 'py-excl' : 'excl'; }
    }
    if (!out.excl && (m = new RegExp('전용(?:면적)?\\s*[:：]?\\s*(\\d+(?:\\.\\d+)?)(?![\\d.]*\\s*[/／])\\s*' + U + '?').exec(t))) { out.excl = toM2(m[1], m[2] || '㎡'); out.basis = m[2] === '평' ? 'py-excl' : 'excl'; }
    if (!out.supply && (m = new RegExp('공급(?:면적)?\\s*[:：]?\\s*(\\d+(?:\\.\\d+)?)(?![\\d.]*\\s*[/／])\\s*' + U + '?').exec(t))) { out.supply = toM2(m[1], m[2] || '㎡'); if (m[2] === '평') { out.py = +m[1]; out.estExcl = pyToExcl(out.py); } if (!out.basis) out.basis = out.py ? 'py-supply' : 'supply'; }
    if (!out.excl && !out.supply && (m = /(\d+(?:\.\d+)?)\s*평(?:형)?/.exec(t))) { out.py = +m[1]; out.supply = toM2(m[1], '평'); out.estExcl = pyToExcl(m[1]); out.basis = 'py-supply'; }
    /* '84타입'·'84A타입'·'84B'·'84형' — 아파트 타입 숫자는 전용면적(12/26 매물 가격 확인 '퇴계이안 84타입'을 면적 없음으로 읽던 것) */
    if (!out.excl && !out.supply && (m = /(?:^|[^\d.가-힣A-Za-z])(\d{2,3}(?:\.\d+)?)\s*(?:[A-Fa-f]\s*)?(?:타입|형)(?![가-힣])/.exec(t) || /(?:^|[\s,(\[])(\d{2,3})([A-Fa-f])(?=$|[\s,.)\]])/.exec(t)) && +m[1] >= 20 && +m[1] <= 300) { out.excl = +m[1]; out.basis = 'type'; }
    if (!out.excl && !out.supply && (m = /(\d+(?:\.\d+)?)\s*(?:㎡|m²|m2)/.exec(t))) { out.excl = +m[1]; out.basis = 'bare'; }
    if (!out.excl && !out.supply) return null;
    if (out.excl && !(out.excl > 5 && out.excl < 2000)) return null;
    return out;
  }

  /** 층 → { floor, total, word: '저'|'중'|'고' } 또는 null.  '12층' · '12/25층' · '12층/25층' · '고/25층' · '저층' */
  function commonPyeongRange(py) {
    if (py === 24 || py === 25) return [59, 60];
    if (py === 33 || py === 34) return [84, 85];
    return null;
  }

  /* 평형대 이름 규칙(엔진 build_site 와 같은 구간 — 시세 파일 u[3], 지도·내 집·내 비서가 쓰는 이름): 전용㎡ → '84㎡대' 등.
     구간은 공개 자료 개별 거래 전용면적으로 확인(tools/check-band-rule-1226-test.js): 45 미만 · 45~55 · 55~65 · 65~80 · 80~90 · 90~105 · 105~125 · 125~150 · 150 이상 */
  var BAND_EDGES = [[45, '40㎡ 이하'], [55, '49㎡대'], [65, '59㎡대'], [80, '74㎡대'], [90, '84㎡대'], [105, '99㎡대'], [125, '114㎡대'], [150, '135㎡대']];
  function bandLabelOf(excl) {
    excl = +excl; if (!(excl > 0)) return '';
    for (var i = 0; i < BAND_EDGES.length; i++) if (excl < BAND_EDGES[i][0]) return BAND_EDGES[i][1];
    return '150㎡ 이상';
  }
  /* 평형(공급 평) → 평형대: 24·25평 → 59㎡대, 33·34평 → 84㎡대 (commonPyeongRange 범위에 그 단지 타입이 없을 때 같은 평형대 행으로) */
  function pyBandLabel(py) { return py === 24 || py === 25 ? '59㎡대' : py === 33 || py === 34 ? '84㎡대' : ''; }

  function pickAptBand(bands, area, areaTypes) {
    var target = area && area.excl;
    var supply = area && area.supply;
    var range = !target && commonPyeongRange(area && area.py);
    var candidates = bands.flatMap(function (band) {
      var types = areaTypes ? areaTypes(band) : [];
      return (types.length ? types : [{ a: +band[4] }]).map(function (type) { return { band: band, exclusive: type.a }; });
    });
    if (!candidates.length) return { pick: null, confirm: false, range: range };
    if (target) {
      var near = function (a, b) { return Math.abs(a.exclusive - target) - Math.abs(b.exclusive - target) || b.band[5] - a.band[5]; };
      /* 12/26 값 일치: 사용자가 쓴 전용(84㎡·84타입·전용 84)은 지도·내 집과 같은 평형대 규칙으로 먼저 — 그 평형대 행이 있으면 그 안에서 가장 가까운 타입.
         평형대 이름이 '○㎡대' 꼴이 아닌 자료(시험용 등)나 그 평형대 행이 없으면 예전처럼 가장 가까운 전용. 3㎡ 넘게 다르면 확인 받음 */
      var lab = bandLabelOf(target), inBand = candidates.filter(function (c) { return c.band[3] === lab; });
      if (inBand.length) { inBand.sort(near); return { pick: inBand[0], confirm: false, range: null, band: lab }; }
      candidates.sort(near);
      var labeled = candidates.some(function (c) { return /㎡(대| 이하| 이상)$/.test(String(c.band[3])); });
      return { pick: candidates[0], confirm: labeled && Math.abs(candidates[0].exclusive - target) > 3, range: null };
    }
    if (range) {
      var same = candidates.filter(function (c) { var a = Math.floor(c.exclusive); return a >= range[0] && a <= range[1]; });   /* 12/25: 60.5㎡도 25평형(반올림 61이라 빠졌음 — 대구 신세계 24평) */
      same.sort(function (a, b) { return a.exclusive - b.exclusive || b.band[5] - a.band[5]; });
      if (!same.length && supply) {
        /* 그 범위에 평형이 없을 때: 흔한 전용률(0.72~0.86) 안에 맞는 평형이 딱 하나면 미리 골라 두고 확인만 받음
           (12/20 시험: 대구 부영6차 '33평' — 전용 60.2·81.2㎡ 단지에서 빈 칸이라 결과 없음. 둘 이상이면 그대로 고르게 둠) */
        var one = candidates.filter(function (c) { var r = c.exclusive / supply; return r >= 0.72 && r <= 0.86; });
        if (one.length === 1) return { pick: one[0], confirm: true, range: null };
        /* 그래도 없으면 같은 평형대 이름(33·34평 → 84㎡대) 행이 하나뿐일 때 그 행 — 확인은 받음(목동 34평 = 전용 89㎡ 같은 옛 단지) */
        var pl = pyBandLabel(area.py), sameLab = pl ? candidates.filter(function (c) { return c.band[3] === pl; }) : [];
        if (sameLab.length === 1) return { pick: sameLab[0], confirm: true, range: null };
      }
      return { pick: same[0] || null, confirm: same.length !== 1, range: range };
    }
    if (!supply) return { pick: null, confirm: false, range: null };
    var fits = candidates.filter(function (c) { var ratio = c.exclusive / supply; return ratio >= 0.65 && ratio <= 0.9; });
    /* 12/25 화면 실사용 시험: 늘 가장 큰 평형을 먼저 골라 '21평 → 전용 59.9㎡(-38%)'·'28평 → 83㎡'·'31평 → 85㎡'처럼 한 단계 큰 평형과 비교했음.
       ① 전용 59~60㎡는 보통 23~26평형, 84~85㎡는 32~36평형 — 평형이 그 범위 밖이면(다른 후보가 있을 때) 뺌
       ② 남은 것 중 전용률이 0.81(새 단지 약 0.75 · 옛 단지 약 0.85 사이)에 가장 가까운 평형. 그래도 확인은 받음 */
    /* '공급 102㎡'처럼 ㎡로 쓴 공급면적도 평형(31평)으로 바꿔 같은 규칙(12/26 은마 공급 102㎡ → 84㎡대로 고르던 것) */
    var py = area && (area.py || Math.round(supply / PY));
    if (py > 0 && fits.length > 1) {
      var keep = fits.filter(function (c) { var e = Math.floor(c.exclusive); return !((e >= 59 && e <= 60 && (py < 23 || py > 26)) || (e >= 84 && e <= 85 && (py < 32 || py > 36))); });
      if (keep.length) fits = keep;
    }
    fits.sort(function (a, b) { return Math.abs(a.exclusive / supply - 0.81) - Math.abs(b.exclusive / supply - 0.81) || b.exclusive - a.exclusive; });
    return { pick: fits[0] || null, confirm: true, range: null };
  }

  function parseFloor(text) {
    var t = String(text || ''), m;
    if ((m = /(\d{1,3})\s*층?\s*[/／]\s*(\d{1,3})\s*층/.exec(t))) { var f = +m[1], n = +m[2]; if (f >= 1 && f <= n) return { floor: f, total: n }; }
    if ((m = /(저|중|고)\s*층?\s*[/／]\s*(\d{1,3})\s*층/.exec(t))) return { word: m[1], total: +m[2] };
    if ((m = /(?:해당\s*층|층수)\s*[:：]?\s*(\d{1,3})/.exec(t))) return { floor: +m[1] };
    if ((m = /(?:^|[^\d])(\d{1,3})\s*층(?!\s*(?:건물|짜리))/.exec(t))) return { floor: +m[1] };
    if ((m = /(저|중|고)층/.exec(t))) return { word: m[1] };
    return null;
  }

  /** 매물 종류 짐작: apt(아파트) · offi(오피스텔) · villa(빌라) · comm(상가·건물) · land(토지) */
  function guessType(text) {
    var t = String(text || '');
    if (/오피스텔/.test(t)) return 'offi';
    if (/토지|임야|지목|농지|대지\s*\d|(?:^|\s)(?:전|답)\s*\d/.test(t) && !/아파트/.test(t)) return 'land';
    if (/상가|점포|사무실|근린|꼬마\s*빌딩|통\s*건물|구분\s*상가/.test(t)) return 'comm';
    /* '더스테이빌딩 다세대'처럼 건물 이름에 '빌딩'이 든 빌라 글은 빌라(12/20 화면 실사용 시험) — '빌딩'만 있으면 상가·건물 */
    if (/빌라|다세대|연립|도시형/.test(t)) return 'villa';
    if (/빌딩/.test(t)) return 'comm';
    return 'apt';
  }

  /* 단지 이름이 아닌 낱말(매물 글에 흔한 말) */
  var STOP = ['매매가', '매도가', '매가', '매매', '전세', '월세', '반전세', '보증금', '전용', '전용면적', '공급', '공급면적', '면적', '평', '평형', '계약', '층', '저층', '중층', '고층', '해당층', '방', '욕실', '화장실', '남향', '남동향', '남서향', '동향', '서향', '북향',
    '확장', '올수리', '수리', '리모델링', '급매', '급급매', '초급매', '입주', '즉시입주', '입주가능', '협의', '가능', '융자', '융자없음', '대출', '주차', '관리비', '엘리베이터', '역세권', '학군', '초품아',
    '매물', '가격', '호가', '희망가', '금액', '만원', '억', '아파트', '단지', '동', '호', '세대', '거실', '주방', '베란다', '발코니', '시스템', '에어컨', '옵션', '풀옵션', '인테리어', '조망', '뷰', '한강뷰',
    '네고', '문의', '연락', '주세요', '드립니다', '있음', '없음', '좋음', '깨끗', '깔끔', '신축', '구축', '준공', '사용승인', '년식', '현관', '구조', '판상형', '타워형', '복도식', '계단식', '중개', '부동산',
    '공인중개사', '사무소', '전화', '세안고', '세안고매매', '갭', '갭투자', '전세끼고', '실입주', '실거주', '투자', '추천', '최저가', '로얄층', '로열층', '탑층', '꼭대기', '1층', '정보', '상세', '설명', '특징',
    /* 종류 낱말 — '아인빌 다세대'·'스타클래스 오피스텔 관리비 별도'가 건물 이름으로 들어가 못 찾음(화면 실사용 시험 12/18) */
    '다세대', '다세대주택', '연립', '연립주택', '빌라', '신축빌라', '오피스텔', '도시형', '도시형생활주택', '원룸', '투룸', '쓰리룸', '별도', '관리비별도', '신도시'];
  /* 실제 4글자 이상 시·군·구 이름(그 밖의 4글자 '○○시·군·구' 낱말이 동 뒤에 오면 단지 이름으로 봄) */
  var SGG4 = ['해운대구', '미추홀구', '남양주시', '동두천시', '서귀포시', '의정부시', '청주시청원구', '창원시마산합포구', '창원시마산회원구'];
  var STOP_RE = /^(?:\d+(?:동|호|층|평|평형|세대|개|년|년식|대|㎡|m²|m2|억|만|원|만원|천)?|[A-Za-z]?\d+[A-Za-z]?(?:동|호)|\d+(?:\.\d+)?|방\d|욕실\d|화\d|\d*[A-Fa-f]?(?:타입|형)|\d{2,3}[A-Fa-f])$/;
  /** 단지 이름 후보 글자(+ 동 이름) — 이 글자로 우리 단지 목록에서 찾아요(assets/ask.js). 주소 낱말(시·구·동)은 따로 */
  function nameHint(text) {
    var t = String(text || '').replace(/\r/g, '\n');
    var m, label = /(?:단지\s*명?|아파트\s*명|건물\s*명|매물\s*명)\s*[:：]\s*([^\n,/|]+)/.exec(t);
    var dong = '', sgg = '', sido = '', sggLv = 0, places = [];
    /* 이름에 붙은 한두 자리 숫자('대송현대2'·'푸른마을4'·'유성1')는 금액이 아니라 단지 번호 — 지우면 '대송현대'로 찾아 1·2단지를 못 가렸음(화면 실사용 시험 12/19) */
    var all = t.replace(/https?:\/\/\S+/g, ' ').replace(new RegExp(MONEY, 'g'), function (m0, off, str) { return /^\d{1,2}$/.test(m0) && /[가-힣A-Za-z]/.test(str.charAt(off - 1)) ? m0 : ' '; }).replace(/[\[\]{}()<>"'“”‘’!?~·•★☆※#@*=+_|\\]/g, ' ').replace(/[,:：/／]/g, ' ');
    var toks = all.split(/\s+/).filter(Boolean);
    var keep = [];
    for (var i = 0; i < toks.length; i++) {
      var w = toks[i].replace(/^[.\-]+|[.\-]+$/g, '');
      if (!w || w.length < 2 && !/^\d+차$/.test(w)) continue;
      var region = /^(서울|부산|대구|인천|전남광주|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(특별시|광역시|특별자치시|특별자치도|통합특별시|도)?$/.exec(w)
        || (!sido && /^(서울|부산|대구|인천|광주|대전|울산|세종)시$/.exec(w));
      if (region) { sido = sido || region[1]; continue; }
      /* 시·군·구는 가장 좁은 것(구 > 군 > 시) · 동·가·읍·면·리는 모아서 끝에 정함(대표 12/17 21:18 화면 실사용 시험: '양구군 서희스타힐스'·'영월읍 하송리 드림채'·'송천동1가 한양'이 서울 같은 이름 단지로 감) */
      /* 주소는 시·군·구가 동·읍·면·리보다 앞 — 동·읍·면·리 뒤에 이름이 아직 없는데 나온 '○구'는 단지 이름('청평면 청평리 청구', 화면 실사용 시험 12/21) */
      /* 4글자 이상도(동 뒤 '경주청구' — 실제 4글자 시·군·구 이름이 아니면 단지 이름, 화면 실사용 시험 12/24) */
      if (/^[가-힣]{1,5}(시|군|구)$/.test(w) && !/아파트|단지/.test(w) && places.length && !keep.length && (w.length <= 3 || SGG4.indexOf(w) < 0) && !/^[중동서남북]구$/.test(w)) { keep.push(w); continue; }
      if (/^[가-힣]{1,5}(시|군|구)$/.test(w) && !/아파트|단지/.test(w)) { var lv = /구$/.test(w) ? 3 : /군$/.test(w) ? 2 : 1; if (lv >= sggLv) { sgg = w; sggLv = lv; } continue; }
      /* 리는 보통 2~3글자(하송리·관촌리) — '세림아름누리'·'웰니스고수리'는 단지 이름. '가'는 '송천동1가'처럼 숫자 뒤만('롯데인벤스가'는 이름) */
      if (STOP.indexOf(w) < 0 && /^[가-힣]{1,5}\d?(동|가|읍|면|리)$/.test(w) && w.length <= (/리$/.test(w) ? 4 : 6) && !/단지|타운|마을|빌$/.test(w) && (!/가$/.test(w) || /\d가$/.test(w))) { places.push(w); continue; }
      if (STOP.indexOf(w) >= 0 || STOP_RE.test(w)) continue;
      if (/[㎡]|m²|m2/.test(w) || /^\d+(\.\d+)?(평|층)/.test(w)) continue;
      if (!/[가-힣A-Za-z]/.test(w)) continue;
      keep.push(w);
    }
    /* 이름이 하나도 안 남았으면 장소처럼 생긴 낱말 하나('대동' 아파트)를 이름으로 */
    /* 주소 차례(읍·면 → 리)를 이룬 리 뒤에 또 나온 '○동'은 주소가 아니라 이름('[전의면 동교리] 재동', 화면 실사용 시험 12/21) → 그 낱말을 먼저 */
    if (!keep.length && !label) { var ni = -1;
      for (var q0 = places.length - 1; q0 >= 2; q0--) if (/동$/.test(places[q0]) && /리$/.test(places[q0 - 1]) && /(읍|면)$/.test(places[q0 - 2])) { ni = q0; break; }
      /* 리는 읍·면 뒤에만 와요 — 동(가) 바로 뒤의 '○리'는 이름('후평동 개나리', 화면 실사용 시험 12/24) */
      if (ni < 0) for (var q1 = 1; q1 < places.length; q1++) if (/리$/.test(places[q1]) && /(동|가)$/.test(places[q1 - 1])) { ni = q1; break; }
      if (ni < 0) for (var q = 0; q < places.length; q++) if (/(동|리)$/.test(places[q])) { ni = q; break; }
      if (ni >= 0) keep.push(places.splice(ni, 1)[0]); }
    for (var pi = 0; pi < places.length; pi++) { var pw0 = places[pi];
      if (/리$/.test(pw0) && pi > 0 && /(읍|면)$/.test(places[pi - 1])) { dong = places[pi - 1] + ' ' + pw0; break; }
      if (!dong && /(동|가|리)$/.test(pw0)) dong = pw0; }
    if (!dong) for (var pj = 0; pj < places.length; pj++) if (/(읍|면)$/.test(places[pj])) { dong = places[pj]; break; }
    var name = label ? label[1].trim() : keep.slice(0, 3).join(' ');
    return { name: name.replace(/\s+/g, ' ').trim().slice(0, 40), dong: dong, sgg: sgg, sido: sido };
  }

  /** 붙여 넣은 글 한 번에 → { type, price, area, floor, name, dong, sgg, ok(무엇이든 읽었는지) } */
  function parseListing(text) {
    var t = String(text || '').slice(0, 4000);
    var price = parsePrice(t), area = parseArea(t), floor = parseFloor(t), nh = nameHint(t);
    return { type: guessType(t), price: price, area: area, floor: floor, name: nh.name, dong: nh.dong, sgg: nh.sgg, sido: nh.sido, ok: !!(price || area || floor || nh.name) };
  }
  /** 첫 화면 찾기 칸: 매물 글처럼 보이나(가격 + 면적·층·매매/전세 같은 말 중 하나 이상) */
  function looksLikeListing(text) {
    var t = String(text || ''); if (t.replace(/\s/g, '').length < 6) return false;
    var p = parsePrice(t); if (!p || p.guess && !/억|만\s*원?/.test(p.raw)) return false;
    var hints = 0;
    if (parseArea(t)) hints++;
    if (parseFloor(t)) hints++;
    if (/매매|전세|월세|호가|매물|급매|보증금/.test(t)) hints++;
    return hints >= 1;
  }

  /* ───────── 2) 실거래 비교 ───────── */
  /** 개별 거래 행(공개 자료 모양) → 공통 모양 {d: YYYYMMDD, ym, area, floor, amt, direct}
      fmt 'apt' price/{구}.json u[11] = [계약일, 전용, 층, 금액, 유형(1 직거래), 신고가]
          'offi' offi/{구}.json t      = [계약일, 전용, 층, 금액, 유형, 신고가]
          'villa' villa/{구}.json tr    = ['계약일', 금액, 전용, 대지권, '층'] */
  function normTrades(rows, fmt) {
    return (rows || []).map(function (r) {
      if (!Array.isArray(r)) return null;
      var o = fmt === 'villa' ? { d: String(r[0]), amt: +r[1], area: +r[2], floor: parseInt(r[4], 10) || null, direct: false }
        : { d: String(r[0]), area: +r[1], floor: r[2] == null ? null : +r[2], amt: +r[3], direct: r[4] === 1, broker: r[4] === 0 };   // broker: 원자료 0(중개)만 — 2(미기재)·1(직거래)은 아님(ChatGPT QA #1008)
      o.ym = o.d.slice(0, 6);
      return o.amt > 0 && o.area > 0 && /^\d{6}/.test(o.d) ? o : null;
    }).filter(Boolean);
  }
  /** 오피스텔·빌라 한 건물에 면적이 여럿인데 매물 글에 면적이 없을 때: 매매는 매매 거래, 전세는 전세 계약에서 면적별 가격 중간값이
      매물 가격과 가장 가까운 면적(로그 비율). 면적이 하나뿐(±15% 안)이거나 비교할 가격이 없으면 null(건물 대표 면적 그대로).
      u = 건물 행(오피스텔 t / 빌라 tr 매매, jl 전세 [연월일, 전용, 층, 보증금]), fmt 'offi'|'villa', o = {kind, price, deposit} → {area, all:[면적…]} */
  function bldAreaGuess(u, fmt, o) {
    if (!u || !o) return null;
    var want = o.kind === 'sale' ? +o.price : o.kind === 'jeonse' ? +(o.price || o.deposit) : 0;
    if (!(want > 0)) return null;
    var rows = o.kind === 'sale' ? normTrades(fmt === 'offi' ? u.t : u.tr, fmt).map(function (t) { return { a: t.area, p: t.amt }; })
      : (u.jl || []).map(function (t) { return { a: +t[1], p: +t[3] }; }).filter(function (t) { return t.a > 0 && t.p > 0; });
    if (!rows.length) return null;
    var groups = [];
    rows.slice().sort(function (x, y) { return x.a - y.a; }).forEach(function (t) {
      var g = groups[groups.length - 1];
      if (g && t.a <= g.a0 * 1.15) g.ps.push(t.p), g.as.push(t.a); else groups.push({ a0: t.a, ps: [t.p], as: [t.a] });
    });
    if (groups.length < 2) return null;
    var best = null;
    groups.forEach(function (g) { var d = Math.abs(Math.log(median(g.ps) / want)); if (!best || d < best.d) best = { d: d, area: Math.round(median(g.as) * 100) / 100 }; });
    /* 1/1 화면 실사용 시험: '범어 더 리브스퀘어 7층 2억 700만'(오피스텔, 면적 없음) → 2년 전 직거래 1건(38.67㎡ 2억 1,000만)에 맞춰 38.67㎡로 보고 '42% 높은 편'
       (52.17㎡ 무리는 8건·가운데값 약 1억 9,350만). 거래 수로 고르면 다른 건물에서 판정이 뒤집힘(ChatGPT #1022 반례: 대치 클래시아·파밀리에 펄시티 등).
       → 고르지 않음: 가장 가까운 무리보다 가격 차이가 10% 안쪽으로만 더 먼 무리가 있으면 '애매함'(amb: 후보 면적) — 화면·AI 가 면적을 먼저 물어요.
       가격이 뚜렷이 다른 면적(한샘하이빌 15.9↔47.3㎡)은 예전처럼 가까운 쪽으로 짐작하고 알려요. */
    var AMB = Math.log(1.1), amb = groups.filter(function (g) { return Math.abs(Math.log(median(g.ps) / want)) <= best.d + AMB; }).map(function (g) { return Math.round(median(g.as) * 100) / 100; });
    var res = { area: best.area, all: groups.map(function (g) { return Math.round(median(g.as) * 10) / 10; }) };
    if (amb.length >= 2) res.amb = amb;
    return res;
  }
  function within(ts, from, to) { return ts.filter(function (t) { return t.ym >= from && t.ym <= to; }); }   // 직거래도 포함(대표 지시 12/21 '모든 거래 그대로')

  /** 층 보정 — 우리 공개 실거래로만 구해요(따로 정한 % 없음).
      방법: ① 같은 단지·같은 평형의 최근 3년 거래(직거래 포함)마다 ㎡당 가격을 그 거래 앞뒤 2개월(5개월 창) 같은 평형 거래의 ㎡당 중간값으로 나눠
              '그 시기 보통 값 대비 몇 배'(rel)를 구해요(창 안 거래가 3건 미만이면 그 거래는 빼요 — 시기 차이를 지우기 위해).
            ② 층을 세 무리로 나눠요: 저층 = 1~3층, 고층 = 이 평형에서 거래된 가장 높은 층의 3분의 2 이상(가장 높은 층이 9층 이상일 때만), 그 밖 = 중층.
            ③ 보정 배수 = (그 층 무리 rel 의 중간값) ÷ (전체 rel 의 중간값).
            ④ 쓸 수 있는 거래가 15건 미만이거나 그 층 무리 거래가 5건 미만이면 보정하지 않고 '자료가 적어 층 보정을 하지 않았어요'라고 알려요.
      floor: 매물 층(숫자) 또는 word '저'·'중'·'고'. 반환 { ok, factor, group, n(그 층 무리 수), nAll, maxFloor, reason } */
  var FLOOR_MIN_ALL = 15, FLOOR_MIN_GROUP = 5;
  function floorGroup(floor, word, maxFloor) {
    if (word) return word === '저' ? 'low' : word === '고' ? (maxFloor >= 9 ? 'high' : 'mid') : 'mid';
    if (!(floor >= 1)) return '';
    if (floor <= 3) return 'low';
    if (maxFloor >= 9 && floor >= Math.ceil(maxFloor * 2 / 3)) return 'high';
    return 'mid';
  }
  var GROUP_KO = { low: '저층(1~3층)', mid: '중층', high: '고층' };
  function floorFactor(trades, fl) {
    fl = fl || {};
    var ts = (trades || []).filter(function (t) { return t.floor >= 1; });
    var maxFloor = ts.reduce(function (m, t) { return Math.max(m, t.floor); }, 0);
    var group = floorGroup(fl.floor, fl.word, maxFloor);
    var base = { ok: false, factor: 1, group: group, groupKo: GROUP_KO[group] || '', n: 0, nAll: 0, maxFloor: maxFloor };
    if (!group) return Object.assign(base, { reason: 'nofloor' });
    var rels = [];
    ts.forEach(function (t) {
      var win = ts.filter(function (x) { return x.ym >= ymAdd(t.ym, -2) && x.ym <= ymAdd(t.ym, 2); });
      if (win.length < 3) return;
      var ref = median(win.map(function (x) { return x.amt / x.area; }));
      if (ref > 0) rels.push({ g: floorGroup(t.floor, '', maxFloor), r: (t.amt / t.area) / ref });
    });
    var mine = rels.filter(function (x) { return x.g === group; });
    base.nAll = rels.length; base.n = mine.length;
    if (rels.length < FLOOR_MIN_ALL || mine.length < FLOOR_MIN_GROUP) return Object.assign(base, { reason: 'thin' });
    var f = median(mine.map(function (x) { return x.r; })) / median(rels.map(function (x) { return x.r; }));
    return Object.assign(base, { ok: true, factor: Math.round(f * 1000) / 1000, reason: '' });
  }
  /* 층 보정 한 줄(화면 '층' 칸). 12/29 화면 실사용 시험: 거래 2건뿐인 단지에서 '같은 층대 거래가 적어(0건, 전체 0건)' — 위 거래 2건과 어긋나 보였음.
     전체가 모자라면 전체 건수만, 층 무리만 모자라면 그 층 무리 건수로 말해요.
     12/29 ChatGPT 검증(#962): nAll 은 단지의 모든 거래가 아니라 앞뒤 2개월에 견줄 거래가 있는 것만이고, 빌라·오피스텔은 다른 평형 거래로 넓혀 구할 때가 있어요
     → '이 평형 거래 N건'이라고 하지 않고 '층 보정에 쓸 수 있는 거래 N건'이라고 말해요(계산은 그대로) */
  function floorNote(ff) {
    if (!ff) return '';
    if (ff.ok) return ff.groupKo + ' 보정 ' + ff.factor.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + '배 — 층 보정에 쓸 수 있는 거래 ' + ff.nAll + '건 중 같은 층대 ' + ff.n + '건으로 구했어요';
    if (ff.reason !== 'thin') return '층을 넣지 않아 층 보정 없이 계산했어요';
    if (!(ff.nAll > 0)) return '층 보정 안 함 — 층끼리 견줄 만큼 거래가 모이지 않았어요';
    if (ff.nAll < FLOOR_MIN_ALL) return '층 보정 안 함 — 층 보정에 쓸 수 있는 거래가 ' + ff.nAll + '건뿐이라(' + FLOOR_MIN_ALL + '건 필요) 차이를 믿기 어려워요';
    return '층 보정 안 함 — 층 보정에 쓸 수 있는 거래 ' + ff.nAll + '건 중 같은 층대(' + ff.groupKo + ')가 ' + ff.n + '건뿐이라(' + FLOOR_MIN_GROUP + '건 필요) 차이를 믿기 어려워요';
  }

  /** 매물 가격을 최근 실거래와 비교.
      o = { trades(normTrades 결과), to(자료 마지막 달 YYYYMM), area(매물 전용㎡), price(매물 만원), floor:{floor,word}, floorTrades(층 보정용 3년 거래, 없으면 trades) }
      기간: 최근 6개월(자료 마지막 달 포함) → 거래가 3건 미만이면 12개월로 넓혀요(넓혔다고 적음). o.spans 로 바꿀 수 있어요(빌라 [6, 12, 36]).
      기준 값 = 그 기간 ㎡당 중간값 × 매물 전용 × 층 보정 배수. 반환 null(거래 없음) 또는
      { n, from, to, months, ppm, base, diff(매물 ÷ 기준 − 1), ff(층 보정), pts([{amt(매물 면적 환산), d, floor}]), rank, lo, hi, widened } */
  function evaluate(o) {
    var ts = o.trades || [], to = String(o.to || ''), area = +o.area || 0, price = +o.price || 0;
    if (!to || !(area > 0)) return null;
    var spans = o.spans || [6, 12], span = 0, use = [], toD = /^\d{8}$/.test(String(o.toD || '')) ? String(o.toD) : '';
    var fromOf = function (sp) { return toD ? periodFromD(toD, sp) : ymAdd(to, -(sp - 1)); };
    for (var i = 0; i < spans.length; i++) { span = spans[i]; use = toD ? ts.filter(function (t) { return t.d.length >= 8 && t.d >= fromOf(span) && t.d <= toD; }) : within(ts, fromOf(span), to); if (use.length >= MIN_DEALS) break; }
    if (!use.length) return null;
    var ppm = median(use.map(function (t) { return t.amt / t.area; }));
    /* 12/26 값 일치: 비교 거래가 모두 매물과 같은 전용(±0.5㎡)이면 3.3㎡당 값 × 면적으로 바꾸지 않고 거래 금액 그대로(가운데값) — 지도·내 집 '최근 시세'와 같은 방식 */
    var same = use.every(function (t) { return Math.abs(t.area - area) <= 0.5; });
    var ff = floorFactor(o.floorTrades || ts, o.floor);
    /* 1년 넘게 거슬러 올라간 같은 단지 거래(o.latest)는 값이 오른 만큼 중간값이 낮게 나와요 → 가장 최근 거래를 기준으로(대표 12/17 20:23 청담4차 48평 '최근 거래 35억대') */
    var lastT = use.slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); })[0];
    if (o.latest && span > 12 && lastT) ppm = lastT.amt / lastT.area;
    var byLast = !!(o.latest && span > 12 && lastT);
    var conv = function (t) { return same ? t.amt : Math.round(t.amt / t.area * area); };
    var base = Math.round((byLast ? conv(lastT) : same ? median(use.map(function (t) { return t.amt; })) : ppm * area) * (ff.ok ? ff.factor : 1));
    var pts = use.map(function (t) { return { amt: conv(t), d: t.d, floor: t.floor }; }).sort(function (a, b) { return a.amt - b.amt; });
    var r = { n: use.length, from: fromOf(span), to: toD || to, dated: !!toD, months: span, ppm: ppm, base: base, ff: ff, pts: pts, same: same,
      lo: pts[0].amt, hi: pts[pts.length - 1].amt, widened: span > 6, few: use.length < MIN_DEALS, byLast: byLast, last: lastT ? { amt: conv(lastT), d: lastT.d } : null };
    if (price > 0) {
      r.diff = price / base - 1;
      r.rank = pts.filter(function (p) { return p.amt < price; }).length;   // 매물보다 싼 거래 수
    }
    return r;
  }
  /** 비교 문장: '최근 거래보다 약 5% 낮은 편이에요' (차이가 2% 안이면 '비슷한 편') */
  function diffWord(diff, ref) {
    if (diff == null || !isFinite(diff)) return { dir: '', text: '' };
    ref = ref || '최근 거래';
    var p = Math.round(Math.abs(diff) * 100), jo = /[가-힣]$/.test(ref) && (ref.charCodeAt(ref.length - 1) - 0xAC00) % 28 ? '과' : '와';
    if (Math.abs(diff) < 0.02) return { dir: 'same', pct: p, text: ref + jo + ' 비슷한 편이에요' };
    return { dir: diff < 0 ? 'low' : 'high', pct: p, text: ref + '보다 약 ' + p + '% ' + (diff < 0 ? '낮은' : '높은') + ' 편이에요' };
  }
  /** 점 그림 위치 문장: '6건 중 싼 쪽에서 3번째 자리' */
  function rankText(r, price) {
    if (!r || !r.pts || !r.pts.length || !(price > 0)) return '';
    var n = r.pts.length, below = r.rank;
    if (price < r.lo) return n + '건 거래보다 모두 낮아요';
    if (price > r.hi) return n + '건 거래보다 모두 높아요';
    return n + '건 중 싼 쪽에서 ' + (below + 1) + '번째 자리예요';
  }

  /** 거래가 적을 때 넓히기: 같은 단지의 비슷한 평형(전용 차이 15% 안) 거래를 ㎡당으로 합쳐요 */
  function similarBands(units, me, pick) {
    var a = +me[4] || 0;
    return (units || []).filter(function (u) { return u !== me && u[0] === me[0] && u[1] === me[1] && u[2] === me[2] && u[8] === me[8] && a > 0 && Math.abs((+u[4] || 0) / a - 1) <= 0.15; })
      .reduce(function (s, u) { return s.concat(pick(u)); }, []);
  }
  /* 같은 동 안에서 단지 이름 맞추기(대표 12/17 20:23 '청담동 대림이편한세상4차' → 행당동 대림e-편한세상을 고름):
     매물 글에 동이 있으면 그 동 단지부터. 실거래 이름은 '청담4차이-편한세상'처럼 동 이름·차수·e/이 표기가 달라, 표기를 맞춘 뒤 두 글자 조각 겹침 + 차수로 점수 */
  function nmNorm(s) { return String(s || '').toLowerCase().replace(/\(.*?\)|아파트|apt/g, '').replace(/e-?편한/g, '이편한').replace(/[\s\-·.]/g, ''); }
  function chaOf(s) { var m = /(\d+)\s*차/.exec(String(s || '')); return m ? +m[1] : 0; }
  function grams(s) { var g = {}, n = 0; for (var i = 0; i < s.length - 1; i++) { var k = s.slice(i, i + 2); if (!g[k]) { g[k] = 1; n++; } } return { g: g, n: n }; }
  function nameScore(q, name, dong) {
    var dn = String(dong || '').replace(/\d*동$/, ''), strip = function (s) { s = nmNorm(s).replace(/\d+차/g, ''); return dn && s.indexOf(dn) === 0 && s.length > dn.length + 1 ? s.slice(dn.length) : s; };
    var a = grams(strip(q)), b = grams(strip(name)); if (!a.n || !b.n) return 0;
    var c = 0; for (var k in a.g) if (b.g[k]) c++;
    var sc = 2 * c / (a.n + b.n), qc = chaOf(q), nc = chaOf(name);
    if (qc && nc && sc >= 0.3) sc += qc === nc ? 0.5 : -1;   // 차수는 이름이 어느 정도 맞을 때만(상지리츠빌4차 ≠ 이편한세상4차)
    return sc;
  }
  /** 글에 쓴 이름이 단지 이름에 얼마나 들어 있나(0~1, 글 쪽 두 글자 묶음 기준) — '삼성래미안' ↔ '강변래미안' 0.5, ↔ '당산삼성래미안4차' 1.
      차수·'아파트'·끝 '단지'·단지 이름 앞 동 이름은 빼고 봐요(12/23 대표 지시 — 이름 비슷한 다른 단지를 바로 고르지 않게) */
  function nameCover(q, name, dong) {
    var dn = String(dong || '').split(' ').pop().replace(/\d*동(\d+가)?$/, ''), strip = function (s) { s = nmNorm(s).replace(/\d+차/g, '').replace(/단지$/, ''); return dn && s.indexOf(dn) === 0 && s.length > dn.length + 1 ? s.slice(dn.length) : s; };
    var qs = strip(q), ns = strip(name); if (!qs || !ns) return 0;
    if (ns.indexOf(qs) >= 0) return 1;
    var a = grams(qs), b = grams(ns); if (!a.n) return 0;
    var c = 0; for (var k in a.g) if (b.g[k]) c++;
    return c / a.n;
  }
  /** 바로 고른 단지보다 글 이름을 더 많이 담은 단지가 같은 지역에 있나 → 그 단지들(있으면 바로 고르지 말고 물어봐요). 글에 차수가 있으면 차수가 같은 단지만 셈 */
  function betterNamed(q, sel, pool) {
    if (!sel || !q) return [];
    var best = function (d) { return [d.apt].concat(d.al || []).reduce(function (m, n) { return Math.max(m, nameCover(q, n, d.dong)); }, 0); };
    var s0 = best(sel); if (s0 >= 0.99) return [];
    var qc = chaOf(q);
    return (pool || []).filter(function (d) { return d && d.key !== sel.key && (!qc || chaOf(d.apt) === qc) && best(d) > s0 + 0.2 && best(d) >= 0.75; });
  }
  /** 자료의 동('영월읍 하송리'·'송천동1가')이 글의 동·읍·면·리와 맞나(글에 '하송리'만 써도) */
  /* 법정동 맞추기(12/23 대표 지시 — 주소+법정동 교차 확인): 글에 쓴 동이 자료의 법정동과 이름만 조금 다를 때
     · 자료 '성수동1가'·'당산동3가' ↔ 글 '성수동'·'당산동' (법정동 '…동N가')
     · 글 행정동 '성수1가1동' → 법정동 '성수동1가', '잠실3동'·'목1동'·'상계10동' → '잠실동'·'목동'·'상계동'
     이름이 다른 동(성수동 ↔ 송정동)은 여전히 안 맞아요 */
  function dongVariants(w) {
    w = String(w || ''); var out = [w], m;
    if ((m = /^(.+?)(\d+)가\d*동$/.exec(w))) out.push(m[1] + '동' + m[2] + '가', m[1] + m[2] + '가');
    else if ((m = /^(.+?)\d+동$/.exec(w)) && m[1].length >= 1) out.push(m[1] + '동');
    return out;
  }
  function legalBase(w) { var m = /^(.+동)\d+가$/.exec(String(w || '')); return m ? m[1] : ''; }
  function dongHit(dd, dong) {
    if (!dong) return true; dd = String(dd || '');
    if (dd === dong) return true;
    var a = dd.split(' '), b = String(dong).split(' ');
    return b.every(function (w) {
      if (a.indexOf(w) >= 0) return true;
      var vs = dongVariants(w);
      return a.some(function (x) { return vs.indexOf(x) >= 0 || (legalBase(x) && vs.indexOf(legalBase(x)) >= 0); });
    });
  }
  /** groups: 단지 묶음 목록({ code, dong, apt, al, n }) → 그 지역(동·읍·면·리 / 시·군·구 이름 sgg — sggOf(code) 로 이름)에서 이름이 맞는 단지(점수 순). 점수 0.4 미만은 버림 */
  function inRegion(groups, reg, name, sggOf) {
    reg = reg || {}; if (!name || !(reg.dong || reg.sgg)) return [];
    var out = [];
    (groups || []).forEach(function (d) {
      if (!d || !dongHit(d.dong, reg.dong)) return;
      if (reg.sgg && sggOf && String(sggOf(d.code) || '').indexOf(reg.sgg) < 0) return;
      var dw = String(d.dong || '').split(' ').pop();
      var sc = [d.apt].concat(d.al || []).reduce(function (m, n) { return Math.max(m, nameScore(name, n, dw)); }, 0);
      if (sc >= 0.4) out.push({ d: d, sc: sc });
    });
    return out.sort(function (a, b) { return b.sc - a.sc || (b.d.n || 0) - (a.d.n || 0); }).map(function (x) { return x.d; });
  }
  /** 후보 목록에서 이름이 맞는 단지(inReg, 점수 순)를 앞으로 — 같은 동 이름 다른 단지보다 먼저(화면 실사용 시험 12/22 '용두동 용두' → '용두'가 7번째였음) */
  function nameFirst(list, inReg) {
    var hit = (inReg || []).filter(function (d) { return list.indexOf(d) >= 0; });
    return hit.concat(list.filter(function (d) { return hit.indexOf(d) < 0; }));
  }
  /** 글 이름 끝에 붙은 번호(가락타운2·무원마을8)가 단지 이름(별명 포함) 중 하나의 끝 번호와 같은가 — 글에 끝 번호가 없으면 늘 참 */
  function tailNumOk(q, names) {
    var t = /(\d+)$/.exec(nmNorm(q).replace(/(차|단지)$/, '')); if (!t) return true;
    return (names || []).some(function (x) { return [nmNorm(x), String(x || '').replace(/[\s()]/g, '')].some(function (y) { var m = /(\d+)(차|단지)?$/.exec(y); return m && +m[1] === +t[1]; }); });
  }
  /** 본 이름 끝 번호가 글 끝 번호와 분명히 다른가(별명이 맞아도 — '가락타운3' 별명 '가락타운2' ← 글 '가락타운2', ChatGPT 교차 검증 12/22) */
  function tailNumClash(q, apt) {
    var t = /(\d+)$/.exec(nmNorm(q).replace(/(차|단지)$/, '')); if (!t) return false;
    var nums = [nmNorm(apt), String(apt || '').replace(/[\s()]/g, '')].map(function (y) { var m = /(\d+)(차|단지)?$/.exec(y); return m ? +m[1] : null; }).filter(function (v) { return v != null; });
    return nums.length > 0 && nums.indexOf(+t[1]) < 0;
  }
  function inDong(groups, dong, name) { return dong ? inRegion(groups, { dong: dong }, name) : []; }
  function kmOf(a, b) { if (!a || !b) return null; var dx = (a[0] - b[0]) * 88.2, dy = (a[1] - b[1]) * 111; return Math.sqrt(dx * dx + dy * dy); }
  /** 근처 같은 평형대 단지 ㎡당 비교. xyOf(u) → [경도, 위도] 를 주면 같은 동만이 아니라 반경 R km 안 단지까지(다른 구 단지도 units 에 있으면 함께).
      대표 12/17 20:43 '가까운 지역부터 비교하고 사용자가 원하면 점점 넓혀 주는 방식' → R 을 주면 그 반경만, 안 주면 1km(다른 단지 3곳 미만이면 다음 단계로).
      반환 배열에 .R(쓴 반경) · .next(더 넓힐 다음 반경, 없으면 0). 가까운 단지 12곳까지(이 단지 포함) */
  var RADII = [1, 2, 3, 5];
  function peers(units, me, to, pick, xyOf, R) {
    var from = ymAdd(to, -11), mxy = xyOf ? xyOf(me) : null, out;
    var pass = function (R) { var o = [], seen = {}; (units || []).forEach(function (u) {
      if (u[3] !== me[3]) return;
      var same = u[0] === me[0] && u[1] === me[1];
      var self = same && u[2] === me[2] && u[8] === me[8];
      var km = self ? 0 : (mxy ? kmOf(mxy, xyOf(u)) : null);
      if (mxy ? (km == null || km > R) : !same) return;
      var k = [u[0], u[1], u[2], u[8]].join('|'); if (seen[k]) return;
      var ts = within(pick(u), from, to); if (ts.length < 2) return;
      seen[k] = 1;
      o.push({ apt: u[2], code: u[0], dong: u[1], km: km, n: ts.length, ppm: median(ts.map(function (t) { return t.amt / t.area; })), me: self });
    }); return o; };
    if (!mxy) { out = pass(0); out.R = 0; out.next = 0; return out.sort(function (a, b) { return a.ppm - b.ppm; }); }
    var use = R || RADII[0];
    out = pass(use);
    if (!R) for (var i = 1; i < RADII.length && out.filter(function (x) { return !x.me; }).length < 3; i++) { use = RADII[i]; out = pass(use); }
    if (out.length > 12) out = out.sort(function (a, b) { return (b.me - a.me) || a.km - b.km; }).slice(0, 12);
    out.R = use; out.next = RADII.filter(function (r) { return r > use; })[0] || 0;
    return out.sort(function (a, b) { return a.ppm - b.ppm; });
  }
  /** 반경 R km 안에 단지가 있는 시·군·구 코드(위치 표 rows 키 '코드|동|지번' 기준) — 다른 구 자료를 받을지 정할 때 */
  function sggNear(rows, mxy, R) {
    var out = {}; if (!rows || !mxy) return [];
    for (var k in rows) { var c = k.slice(0, 5); if (out[c]) continue; var km = kmOf(mxy, rows[k]); if (km != null && km <= R) out[c] = 1; }
    return Object.keys(out);
  }

  /** 전세 끼고 사기: 필요한 현금 = 매물 가격 − 전세 보증금(시세). 전세가율 = 전세 ÷ 매물 가격. 세금·중개보수·이사 비용은 따로 */
  function gapCash(price, jeonse) {
    if (!(price > 0) || !(jeonse > 0)) return null;
    return { cash: Math.max(0, price - jeonse), ratio: jeonse / price };
  }
  /** 대출 한도 어림(소득·DSR 빼고 LTV·가격대별 최대 금액만): R = assets/loan-rules.js, g = 'reg'|'capfree'|'local', own = 'none'|'first'
      반환 { ltv, cap, max, by: 'ltv'|'cap' } */
  function loanHint(price, R, g, own) {
    if (!R || !(price > 0)) return null;
    var ltv = R.ltvOf ? R.ltvOf(g, own) : null; if (ltv == null) return null;
    var cap = R.capOf ? R.capOf(price, g) : Infinity, byLtv = Math.floor(price * ltv);
    var max = Math.min(byLtv, cap);
    return { ltv: ltv, cap: cap, max: max, by: byLtv <= cap ? 'ltv' : 'cap' };
  }
  /** 월세 수익률(1년 월세 ÷ (매물 가격 − 보증금)) */
  function yieldOf(price, deposit, rent) {
    price = +price || 0; deposit = +deposit || 0; rent = +rent || 0;
    if (!(price > deposit) || !(rent > 0)) return null;
    return rent * 12 / (price - deposit);
  }
  /** 상가·건물 거래 줄(comm 공개 자료 tr) → 같은 동·같은 종류 최근 12개월 ㎡당 중간값. 지번은 쓰지도 돌려주지도 않아요.
      rows: [계약일, 동, 지번, 용도, 용도지역, 건물면적, 대지면적, 층, 금액, 표시], kind 'c'(집합: 건물면적) | 'g'(통건물: 대지면적) */
  function commStat(rows, dong, kind, to) {
    var from = ymAdd(to, -11), ps = [];
    (rows || []).forEach(function (t) {
      if (!Array.isArray(t) || (dong && t[1] !== dong)) return;
      var ym = String(t[0]).slice(0, 6); if (ym < from || ym > to) return;
      if (t[9] & 2) return;                              // 지분 거래만 빼기(직거래는 포함 — 대표 지시 12/21)
      var a = kind === 'g' ? +t[6] : +t[5]; if (!(a > 0) || !(t[8] > 0)) return;
      ps.push(t[8] / a);
    });
    if (!ps.length) return null;
    ps.sort(function (a, b) { return a - b; });
    return { n: ps.length, ppm: median(ps), lo: ps[0], hi: ps[ps.length - 1], from: from, to: to, pts: ps };
  }

  /* ───────── 3) 주소·넘겨주기(금액은 주소에 넣지 않음) ───────── */
  var URL_KEYS = ['sd', 'd', 'b', 't', 'g', 'dn', 'mode', 'src'];
  /** 다른 화면 → check/ 주소. 단지 키(sd·d)·평형(b)·종류(t)·구(g)·동(dn)·모드만 — 금액·글은 받지 않아요 */
  function prefillUrl(site, o) {
    var q = [];
    URL_KEYS.forEach(function (k) {
      var v = o && o[k]; if (v == null || v === '') return;
      v = String(v).slice(0, 80);
      if (hasAmount(v)) return;                          // 금액처럼 보이는 값은 버림
      q.push(k + '=' + encodeURIComponent(v));
    });
    return String(site || '') + 'check/' + (q.length ? '?' + q.join('&') : '');
  }
  /** 금액이 들어 있나: '억'·'만원'·'원' 금액, 4자리 넘는 숫자 덩어리(평형 '84㎡대'·구 코드 5자리·지번은 예외로 봄) */
  function hasAmount(s) {
    s = String(s || '');
    try { s = decodeURIComponent(s); } catch (e) {}
    if (/\d\s*억|\d\s*만\s*원?|\d\s*천\s*만|\d[\d,]*\s*원(?![가-힣])/.test(s)) return true;
    if (/(?:^|[?&#])(?:p|price|amt|v|won|dep|deposit|rent|want|text|title|q)=/i.test(s)) return true;
    return false;
  }
  /** 공유하기(share_target)로 받은 값 읽기 → { text, clean(주소에서 title·text·url 을 뺀 경로) } */
  function readShare(search, path, hash) {
    var p; try { p = new URLSearchParams(search || ''); } catch (e) { return { text: '', clean: null }; }
    var parts = ['title', 'text', 'url'].map(function (k) { return p.get(k) || ''; }).filter(Boolean);
    if (!parts.length) return { text: '', clean: null };
    ['title', 'text', 'url'].forEach(function (k) { p.delete(k); });
    var rest = p.toString();
    return { text: parts.join('\n').slice(0, 4000), clean: (path || '') + (rest ? '?' + rest : '') + (hash || '') };
  }
  /** 같은 탭 안에서 글·금액 넘겨주기(sessionStorage) */
  function stash(ss, o) { try { ss.setItem(HAND_KEY, JSON.stringify({ t: String(o && o.text || '').slice(0, 4000), at: Date.now() })); return true; } catch (e) { return false; } }
  function take(ss) {
    try { var v = ss.getItem(HAND_KEY); ss.removeItem(HAND_KEY); if (!v) return ''; var o = JSON.parse(v); return o && Date.now() - (+o.at || 0) < 30 * 60000 ? String(o.t || '') : ''; } catch (e) { return ''; }
  }

  /* ───────── 4) 내가 본 매물(이 기기 localStorage 에만) ───────── */
  var SAFE = function (s, n) { return String(s == null ? '' : s).replace(/[<>"'&\n\r]/g, '').slice(0, n || 40); };
  function cleanSeen(x) {
    if (!x || typeof x !== 'object') return null;
    var o = { id: SAFE(x.id, 120), t: /^(apt|offi|villa|comm|land)$/.test(x.t) ? x.t : 'apt', at: +x.at || 0, apt: SAFE(x.apt), band: SAFE(x.band, 16), dong: SAFE(x.dong, 20),
      sd: /^s\d\d$/.test(x.sd) ? x.sd : '', g: /^\d{5}$/.test(x.g) ? x.g : '', d: SAFE(x.d, 120), b: SAFE(x.b, 16), kind: /^(sale|jeonse|wolse)$/.test(x.kind) ? x.kind : 'sale',
      price: +x.price > 0 ? Math.round(+x.price) : 0, deposit: +x.deposit > 0 ? Math.round(+x.deposit) : 0, rent: +x.rent > 0 ? Math.round(+x.rent) : 0,
      area: +x.area > 0 ? Math.round(+x.area * 100) / 100 : 0, floor: +x.floor > 0 ? Math.round(+x.floor) : 0, diff: isFinite(+x.diff) && x.diff !== null && x.diff !== '' ? Math.round(+x.diff * 1000) / 1000 : null,
      want: +x.want > 0 ? Math.round(+x.want) : 0 };
    if (!o.id) return null;
    return o;
  }
  /* 같은 매물인지 보는 표시(금액 포함) — 이 기기 안에서 겹침을 막는 데만 쓰고 주소·화면 어디에도 내보내지 않아요 */
  function seenSig(x) { return [x.t || 'apt', x.d || x.apt || '', x.b || x.band || '', x.kind || 'sale', Math.round(+x.price || +x.deposit || 0), Math.round(+x.rent || 0), x.floor || ''].join('~'); }
  function seenParse(s) { try { var a = JSON.parse(s || '[]'); return Array.isArray(a) ? a.map(cleanSeen).filter(Boolean).slice(0, SEEN_MAX) : []; } catch (e) { return []; } }
  /** 목록 칸 id: 금액이 들어가지 않는 짧은 값(시각 + 난수) */
  function seenId() { return 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function seenAdd(list, x) {
    var sig = seenSig(x), old = (list || []).filter(function (y) { return seenSig(y) === sig; })[0];
    var o = cleanSeen(Object.assign({}, old || {}, x, { id: (old && old.id) || x.id || seenId(), at: Date.now(), want: x.want || (old && old.want) || 0 })); if (!o) return list || [];
    return [o].concat((list || []).filter(function (y) { return y.id !== o.id && seenSig(y) !== sig; })).slice(0, SEEN_MAX);
  }
  function seenSet(list, id, patch) { return (list || []).map(function (y) { return y.id === id ? cleanSeen(Object.assign({}, y, patch)) || y : y; }); }
  var TYPE_KO = { apt: '아파트', offi: '오피스텔', villa: '빌라', comm: '상가·건물', land: '토지' };
  /** '내가 본 매물' 목록 HTML — 열기 단추(data-seen-open)·지우기 단추(data-seen-del). 금액은 화면에만, 링크 주소에는 넣지 않아요 */
  function seenHtml(list) {
    if (!list || !list.length) return '<p class="cks-none">아직 평가한 매물이 없어요. 매물을 평가하면 이 기기에 자동으로 모여요.</p>';
    return '<ul class="cks-list">' + list.map(function (x) {
      var dw = x.diff != null ? diffWord(x.diff) : null, dt = new Date(x.at || 0);
      var when = x.at ? (dt.getMonth() + 1) + '월 ' + dt.getDate() + '일' : '';
      var sub = [TYPE_KO[x.t] || '', x.dong, x.band || (x.area ? x.area + '㎡' : ''), x.floor ? x.floor + '층' : '', when].filter(Boolean).join(' · ');
      return '<li><button type="button" class="cks-open" data-seen-open="' + esc(x.id) + '"><b>' + esc(x.apt || x.dong || '이름 없는 매물') + '</b><span class="cks-p">' + esc(priceLine(x)) + '</span>'
        + (dw && dw.text ? '<span class="cks-d cks-' + dw.dir + '">' + esc(dw.text.replace(/이에요$/, '')) + '</span>' : '')
        + (x.want ? '<span class="cks-w">원하는 가격 ' + esc(won(x.want)) + '</span>' : '')
        + '<small>' + esc(sub) + '</small></button>'
        + '<button type="button" class="cks-del" data-seen-del="' + esc(x.id) + '" aria-label="' + esc((x.apt || '이 매물') + ' 지우기') + '">지우기</button></li>';
    }).join('') + '</ul>';
  }
  var SEEN_CSS = '.cks-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}.cks-list li{display:flex;gap:6px;align-items:stretch;border:1px solid #E5E8EB;border-radius:14px;background:#fff}'
    + '.cks-open{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;font:inherit;background:none;border:0;padding:10px 12px;cursor:pointer;color:#191F28;min-height:56px}'
    + '.cks-open b{font-size:15.5px}.cks-p{font-size:14.5px;font-weight:700}.cks-d{font-size:13px;font-weight:700;color:#4E5968}.cks-d.cks-low{color:#1D63D8}.cks-d.cks-high{color:#CC2536}'
    + '.cks-w{font-size:12.5px;color:#8A6D1E;font-weight:700}.cks-open small{font-size:12.5px;color:#4E5968}'
    + '.cks-del{flex:none;font:inherit;font-size:13.5px;font-weight:700;color:#4E5968;background:#F2F4F6;border:0;border-radius:0 13px 13px 0;padding:0 12px;min-width:64px;min-height:44px;cursor:pointer}.cks-none{font-size:14px;color:#4E5968;margin:0}';
  var OPEN_KEY = 'jdj_check_open';
  /** 목록 단추 연결(check/·내 집 시세 공용): 열기 = 이 탭 sessionStorage 에 id 만 두고 check/ 로(주소에는 단지 키·평형·종류만) */
  function seenWire(box, site, ls, ss, onChange) {
    if (!box || box._ckw) return; box._ckw = 1;
    box.addEventListener('click', function (e) {
      var del = e.target.closest && e.target.closest('[data-seen-del]'), op = e.target.closest && e.target.closest('[data-seen-open]');
      if (del) { var list = seenDel(seenLoad(ls), del.getAttribute('data-seen-del')); seenSave(ls, list); if (onChange) onChange(list); return; }
      if (op) {
        var id = op.getAttribute('data-seen-open'), x = seenLoad(ls).filter(function (y) { return y.id === id; })[0]; if (!x) return;
        try { ss.setItem(OPEN_KEY, id); } catch (er) {}
        root.location.href = prefillUrl(site, { t: x.t, sd: x.sd, d: x.d, b: x.b, g: x.t === 'apt' ? '' : x.g });
      }
    });
  }
  function takeOpen(ss) { try { var v = ss.getItem(OPEN_KEY); ss.removeItem(OPEN_KEY); return v || ''; } catch (e) { return ''; } }
  function seenDel(list, id) { return (list || []).filter(function (y) { return y.id !== id; }); }
  function seenLoad(ls) { try { return seenParse(ls.getItem(SEEN_KEY)); } catch (e) { return []; } }
  function seenSave(ls, list) { try { ls.setItem(SEEN_KEY, JSON.stringify((list || []).slice(0, SEEN_MAX))); return true; } catch (e) { return false; } }
  /** 원하는 가격 근처(±3%) 최근 거래 수 — 이 기기 안에서만 계산 */
  function nearWant(pts, want) { if (!(want > 0) || !pts) return 0; return pts.filter(function (p) { return Math.abs(p.amt / want - 1) <= 0.03 + 1e-9; }).length; }
  function priceLine(x) {
    if (!x) return '';
    if (x.kind === 'wolse') return '월세 ' + eok(x.deposit) + '/' + (x.rent || 0).toLocaleString('ko-KR') + '만';
    return (x.kind === 'jeonse' ? '전세 ' : '매매 ') + won(x.price);
  }


  /* ---------- 아파트 매물 가격 비교 흐름(check/index.html evalApt 에서 옮김 — 화면과 AI 도구 price_check 가 같은 함수, engine #333 v2 도구 층 12/24) ----------
     o: { M(mine-core), bands(그 단지 평형 행, 넓이 순), units(같은 구 단지 파일 행 전체), band(지금 고른 평형 이름), area(매물 전용㎡, 0 이면 모름), shownArea(화면에 보인 면적),
          months(index.json months), to(마지막 자료 달 YYYYMM), price(만 원), kind('sale'|'jeonse'|'wolse'), floor(층 숫자), word('고층' 같은 말) }
     돌려줌: null(그 단지 개별 실거래 자료 없음) | { u, row, area, pick, own, latest, directDeals, r(evaluate 결과), scope('band'|'similar'|'near') } */
  function aptEval(o) {
    var M = o.M, bs = o.bands || [], units = o.units || [], price = o.kind === 'sale' ? o.price : 0;
    var chosen = o.area > 0 ? pickAptBand(bs, { excl: o.area }, M.areaTypes).pick : null;
    var row = chosen ? chosen.band : bs.filter(function (x) { return x[3] === o.band; })[0];
    var u = row && M.areaUnit(row, o.area || o.shownArea, o.months);
    if (!u || !Array.isArray(u[11])) return null;
    var area = o.area || o.shownArea || +u[4], to = o.to, toD = /^\d{8}$/.test(String(o.toD || '')) ? String(o.toD) : '';
    /* o.withRecent(행) = 이번 달 신고 중 계약까지(price-sheet withRecent) · o.toD = 구 마지막 계약일 — 화면·AI price_check 가 같은 값을 넘김 */
    var pick = function (x) { return normTrades(o.withRecent ? (o.withRecent(x) || x)[11] : x[11], 'apt'); }, inTo = function (t) { return toD ? t.d <= toD : t.ym <= to; };
    var selectedType = M.areaPick(M.areaTypes(row), area);
    var own = pick(u).filter(function (t) { return !selectedType || (Math.round(t.area) >= selectedType.lo && Math.round(t.area) <= selectedType.hi); });
    /* 12/26 값 일치(퇴계이안 '84㎡' → 84 × 3.3㎡당으로 계산하던 것): 사용자가 쓴 면적·화면 대표 면적(85.0)이 이 타입 실제 거래 전용(84.99㎡)과 1.5㎡ 안이면
       실제 거래 전용(가장 많이 거래된 전용)으로 맞춰요 — 같은 타입 거래 금액을 그대로 비교(evaluate same)하고 화면·AI 에 '전용 84.99㎡'로 보여요 */
    var areaN = {}; own.forEach(function (t) { var k = String(t.area); areaN[k] = (areaN[k] || 0) + 1; });
    var typA = Object.keys(areaN).sort(function (x, y) { return areaN[y] - areaN[x] || +x - +y; })[0];
    /* 같은 평형대 이름(114㎡ → 114㎡대 112.47㎡)이고 3㎡ 안이어도 같은 타입으로 봐요 */
    if (typA != null && +typA > 0 && (Math.abs(+typA - area) <= 1.5 || (Math.abs(+typA - area) <= 3 && bandLabelOf(+typA) === bandLabelOf(area)))) area = +typA;
    var fl = { floor: o.floor, word: o.word };
    var latest = own.filter(function (t) { return !t.direct && inTo(t); }).sort(function (a, b) { return b.d.localeCompare(a.d); })[0];
    var directDeals = own.filter(function (t) { return t.direct && inTo(t); }).sort(function (a, b) { return b.d.localeCompare(a.d); });
    /* 매매가 비교(전세·월세 매물도 매매 시세는 함께 봐요) */
    var r = evaluate({ trades: own, to: to, toD: toD, area: area, price: price, floor: fl }), scope = 'band';
    if (!r || r.n < MIN_DEALS) {
      var sim = similarBands(units, row, pick);
      if (sim.length) { var r2 = evaluate({ trades: own.concat(sim), floorTrades: own, to: to, toD: toD, area: area, price: price, floor: fl }); if (r2 && (!r || r2.n > r.n)) { r = r2; scope = 'similar'; } }
      /* 같은 단지·같은 평형대 다른 전용면적 거래 — 다른 단지보다 먼저(12/23 실사용 시험: 괴산 월드 23평) */
      var ownAll = pick(row);
      if (ownAll.length > own.length && (!r || r.n < MIN_DEALS)) { var r4 = evaluate({ trades: ownAll, floorTrades: own, to: to, toD: toD, area: area, price: price, floor: fl }); if (r4 && (!r || r4.n > r.n)) { r = r4; scope = 'similar'; } }
    }
    if ((!r && !latest) || (r && r.n < 2)) {   // 같은 단지 거래가 2건이면 다른 단지 평균보다 같은 단지(12/17 함안 동신)
      var near = units.filter(function (x) { return x[0] === u[0] && x[1] === u[1] && x[3] === u[3] && !(x[2] === u[2] && x[8] === u[8]); }).reduce(function (a, x) { return a.concat(pick(x)); }, []);
      if (near.length) {
        var r3 = evaluate({ trades: near, floorTrades: own, to: to, toD: toD, area: area, price: price, floor: fl });
        /* 12/31 화면 실사용 시험: 대전 문화로얄 59㎡대 — 이 단지 최근 1년 거래 1건(1억 원)인데 같은 동 다른 단지 평균(1억 9,364만)으로 비교해
           매물 9,400만 원을 '최근 거래보다 약 51% 낮은 편'이라 함. 같은 단지 거래가 1건이라도 있고 다른 단지 기준이 그 값과 30% 넘게 다르면
           다른 단지가 이 단지와 값이 다른 곳이므로 같은 단지 거래(적어 참고용)로 비교해요. */
        /* 경계는 정수로(13,000 ÷ 10,000 − 1 = 0.30000000000000004 같은 소수 오차로 '딱 30%'를 넘었다고 보지 않게 — ChatGPT QA #1008).
           같은 단지 거래가 중개(원자료 0)로 적힌 것이 없으면(직거래·미기재뿐) 예전처럼 다른 단지로(한 건만으로 판정하지 않음 — ChatGPT QA #1008) */
        var inR = function (t) { return String(r.from).length >= 8 ? t.d >= String(r.from) && t.d <= String(r.to) : t.ym >= String(r.from) && t.ym <= String(r.to); };
        var ownBroker = r && own.some(function (t) { return t.broker && inR(t); });   // 중개(0)로 적힌 거래만 — 미기재(2)·직거래(1)는 예전처럼 다른 단지
        var ownOff = r3 && r && r.n >= 1 && r.base > 0 && ownBroker && Math.abs(r3.base - r.base) * 100 > r.base * 30;
        if (r3 && (!r || r3.n > r.n) && !ownOff) { r = r3; scope = 'near'; }
      }
    }
    /* 사용자가 쓴 면적의 평형대(84㎡대)가 이 단지에 없어 다른 평형대(74㎡대) 거래로 어림했을 때 — 화면·AI 가 '단지·면적 확인' 안내를 붙이게 */
    var wantLab = o.area > 0 ? bandLabelOf(o.area) : '', bandMiss = wantLab && /㎡(대| 이하| 이상)$/.test(String(row[3])) && row[3] !== wantLab ? { want: wantLab, got: row[3], area: area } : null;
    return { u: u, row: row, area: area, pick: pick, own: own, latest: latest, directDeals: directDeals, r: r, scope: scope, bandMiss: bandMiss };
  }
  /** 오피스텔·빌라 매물 평가(매물 가격 확인 화면 evalBld 와 AI price_check 가 같이 부름 — 12/26 대표 '화면과 AI 같은 기준·같은 숫자')
      o = {u 건물 행, doc 구 파일(offi units·villa b), isO, vto 자료 끝 달, area 전용㎡(0이면 가격으로 고름), price, kind, deposit, floor}
      → {area, ag(면적 고름), r(evaluate 결과), scope 'own'|'dong', jl(전세 계약), jeon(같은 면적 전세 어림)} */
  function bldEval(o) {
    var u = o.u, doc = o.doc || {}, isO = !!o.isO, fmt = isO ? 'offi' : 'villa', vto = String(o.vto || '');
    var ag = o.area > 0 ? null : bldAreaGuess(u, fmt, { kind: o.kind || 'sale', price: o.price, deposit: o.deposit });
    var area = o.area > 0 ? +o.area : ag ? ag.area : +u.a || 0;
    if (ag && ag.amb) return { area: 0, ag: ag, need: ag.amb, r: null, scope: '', jl: [], jeon: 0 };   // 면적이 애매하면 한 가지로 판정하지 않음(1/1 #1022)
    if (!(area > 0)) return { area: 0, ag: ag, r: null, scope: '', jl: [], jeon: 0 };
    var own = normTrades(isO ? u.t : u.tr, fmt), fl = { floor: o.floor }, price = (o.kind || 'sale') === 'sale' ? +o.price || 0 : 0;
    var r = evaluate({ trades: own, to: vto, area: area, price: price, floor: fl, spans: isO ? [6, 12] : [6, 12, 36] }), scope = 'own';
    if (!r || r.n < MIN_DEALS) {
      var rows = (isO ? doc.units : doc.b) || [];
      var near = rows.filter(function (x) { return x !== u && x.d === u.d; }).reduce(function (a, x) { return a.concat(normTrades(isO ? x.t : x.tr, fmt).filter(function (t) { return Math.abs(t.area / area - 1) <= 0.2; })); }, []);
      var r2 = near.length ? evaluate({ trades: near, floorTrades: own, to: vto, area: area, price: price, floor: fl, spans: [6, 12] }) : null;
      if (r2 && (!r || r2.n > r.n)) { r = r2; scope = 'dong'; }
    }
    var jl = (u.jl || []).map(function (t) { return { ym: String(t[0]).slice(0, 6), area: +t[1], dep: +t[3] }; }).filter(function (t) { return t.area > 0 && t.dep > 0 && t.ym >= ymAdd(vto, -11); });
    var jeon = jl.length ? Math.round(median(jl.map(function (t) { return t.dep / t.area; })) * area) : 0;
    return { area: area, ag: ag, r: r, scope: scope, jl: jl, jeon: jeon };
  }
  /** 구분상가 건물 하나의 거래(comm-bldg units[].t = [계약일, 전용㎡, 층, 금액, 신고가, 직거래 1|지분 2]) → commStat 과 같은 모양(전용 ㎡당, 지분 거래 뺌, 최근 3년 공개분 전체) */
  function bldgStat(u) {
    var ps = [], ds = [];
    ((u && u.t) || []).forEach(function (x) { if (!Array.isArray(x) || (x[5] & 2) || !(x[1] > 0) || !(x[3] > 0)) return; ps.push(x[3] / x[1]); ds.push(String(x[0]).slice(0, 6)); });
    if (!ps.length) return null;
    ps.sort(function (a, b) { return a - b; }); ds.sort();
    return { n: ps.length, ppm: median(ps), lo: ps[0], hi: ps[ps.length - 1], from: ds[0], to: ds[ds.length - 1], pts: ps };
  }
  /** 상가·건물 매물 평가(화면 evalComm 과 AI price_check 공용) — o = {doc comm/{구}.json, k 'c' 한 칸|'g' 건물 한 채, dn 동, to, area, price, unit(구분상가 건물 행 — 지번·이름으로 찾았을 때)}
      건물을 찾았고 그 건물 거래가 MIN_DEALS 이상이면 그 건물 거래로, 아니면 동 → 구 전체(기존 화면 규칙) */
  function commEval(o) {
    var doc = o.doc || {}, k = o.k === 'g' ? 'g' : 'c', dn = o.dn || '', to = String(o.to || doc.to || ''), area = +o.area || 0, price = +o.price || 0;
    if (!(area > 0)) return null;
    var s = null, where = 'dong', wide = false;
    if (k === 'c' && o.unit) { var sb = bldgStat(o.unit); if (sb && sb.n >= MIN_DEALS) { s = sb; where = 'bldg'; } }
    if (!s) {
      var rows = (doc.tr && doc.tr[k]) || [];
      s = commStat(rows, dn, k, to); where = dn ? 'dong' : 'sgg';
      if ((!s || s.n < MIN_DEALS) && dn) { var s2 = commStat(rows, '', k, to); if (s2) { s = s2; wide = true; where = 'sgg'; } }
    }
    var per = price / area;
    var r = s ? { diff: per / s.ppm - 1, base: Math.round(s.ppm * area), pts: s.pts.map(function (v) { return { amt: Math.round(v * area) }; }), n: s.n, lo: Math.round(s.lo * area), hi: Math.round(s.hi * area) } : null;
    if (r) r.rank = r.pts.filter(function (p) { return p.amt < price; }).length;
    return { s: s, r: r, per: per, where: where, wide: wide, k: k };
  }
  var API = { aptEval: aptEval, periodFromD: periodFromD, PY: PY, bldAreaGuess: bldAreaGuess, MIN_DEALS: MIN_DEALS, SEEN_KEY: SEEN_KEY, SEEN_MAX: SEEN_MAX, HAND_KEY: HAND_KEY, FLOOR_MIN_ALL: FLOOR_MIN_ALL, FLOOR_MIN_GROUP: FLOOR_MIN_GROUP, GROUP_KO: GROUP_KO, URL_KEYS: URL_KEYS,
    median: median, ymAdd: ymAdd, ymLabel: ymLabel, won: won, eok: eok, esc: esc, pctText: pctText,
    toMan: toMan, parsePrice: parsePrice, parseArea: parseArea, pickAptBand: pickAptBand, bandLabelOf: bandLabelOf, commonPyeongRange: commonPyeongRange, parseFloor: parseFloor, guessType: guessType, nameHint: nameHint, parseListing: parseListing, looksLikeListing: looksLikeListing,
    normTrades: normTrades, floorGroup: floorGroup, floorFactor: floorFactor, floorNote: floorNote, evaluate: evaluate, diffWord: diffWord, rankText: rankText, similarBands: similarBands, peers: peers,
    gapCash: gapCash, loanHint: loanHint, yieldOf: yieldOf, commStat: commStat, bldEval: bldEval, bldgStat: bldgStat, commEval: commEval,
    nameCover: nameCover, betterNamed: betterNamed, prefillUrl: prefillUrl, hasAmount: hasAmount, readShare: readShare, stash: stash, take: take,
    cleanSeen: cleanSeen, seenParse: seenParse, seenId: seenId, seenSig: seenSig, seenAdd: seenAdd, seenSet: seenSet, seenDel: seenDel, seenHtml: seenHtml, SEEN_CSS: SEEN_CSS, seenWire: seenWire, takeOpen: takeOpen, OPEN_KEY: OPEN_KEY, TYPE_KO: TYPE_KO, seenLoad: seenLoad, seenSave: seenSave, nearWant: nearWant, priceLine: priceLine, inDong: inDong, nameFirst: nameFirst, tailNumOk: tailNumOk, tailNumClash: tailNumClash, inRegion: inRegion, dongHit: dongHit, nameScore: nameScore, sggNear: sggNear, RADII: RADII, pyToExcl: pyToExcl };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.JDJ_CHECK = API;
})(typeof self !== 'undefined' ? self : this);
