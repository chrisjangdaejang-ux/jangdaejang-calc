/* 홈이 읽는 공개 자료의 문 — 여기서 모양 전체를 검사해 통과한 것만 화면에 넘김(총괄·ChatGPT #1078, 2027-01-02).
   왜: 화면 곳곳에서 조건을 하나씩 더하다 보니 새 반례마다 또 샜음(0건인데 신고가 1건, null 을 0으로, 잘못된 지역 코드·금액).
   규칙: ① 화면(assets/home2.js)은 공개 자료를 JDJ_HOMEDATA.load 로만 받음 — 다른 길 없음(tools/home-data-test.js 가 확인)
         ② 값을 고치거나 채우지 않음. 모르는 값을 0으로 읽지 않음 ③ 문서의 뼈대가 하나라도 틀리면 문서 전체를 버림(null = 못 받은 것과 같음 → 다시 불러오기)
         ④ 거래 줄은 한 줄씩 봐서 틀린 줄만 버림(건수는 문서의 값 그대로, 줄 수와 맞지 않으면 ③) ⑤ 여기 적힌 항목만 넘김 — 새 항목을 쓰려면 이 파일에 모양을 먼저 적음
   건수 사이의 관계는 자료를 만드는 엔진의 식(scripts/brief.py market_trades·today_feed.py card)에서 온 것. window.JDJ_HOMEDATA */
(function (root) {
  'use strict';
  /* ---------- 낱말 ---------- */
  var obj = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x); };
  var str = function (x) { return typeof x === 'string' && x.trim() !== '' && !/undefined|NaN|\[object/.test(x); };
  var num = function (x) { return typeof x === 'number' && isFinite(x); };
  var cnt = function (x) { return Number.isSafeInteger(x) && x >= 0 && x <= 1e9; };
  var is = function (re) { return function (x) { return typeof x === 'string' && re.test(x); }; };   // ['ok'] 처럼 감싼 값이 글자로 바뀌어 통과하지 않게, 정규식은 꼭 이걸로
  var span = function (a, b, whole) { return function (x) { return num(x) && x >= a && x <= b && (!whole || Number.isInteger(x)); }; };
  var floor = span(-10, 200, true), amt = span(0, 1e7, true);
  var pos = function (x) { return cnt(x) && x > 0; };
  var won = function (x) { return pos(x) && x <= 1e7; };                         // 만원 단위 1조까지(그보다 크면 단위가 잘못된 것)
  var rate = function (x) { return num(x) && Math.abs(x) <= 1000; };            // 변동률 %
  var txt = function (x) { return typeof x === 'string'; };
  var flag = function (x) { return x === 0 || x === 1; }, bool = function (x) { return typeof x === 'boolean'; };
  var SD = ['11', '12', '26', '27', '28', '30', '31', '36', '41', '43', '44', '47', '48', '50', '51', '52'];   // 지금 쓰는 시·도 앞자리(공개 지역 256곳 모두 여기에 듦)
  var code = function (x) { return typeof x === 'string' && /^\d{5}$/.test(x) && SD.indexOf(x.slice(0, 2)) >= 0; };
  var ymdOk = function (y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return y >= 2006 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
  var day = function (x) { var m = typeof x === 'string' && /^(\d{4})-(\d\d)-(\d\d)$/.exec(x); return !!m && ymdOk(+m[1], +m[2], +m[3]); };
  var ymd = function (x) { return pos(x) && ymdOk(Math.floor(x / 1e4), Math.floor(x / 100) % 100, x % 100); };
  var at = function (x) { return typeof x === 'string' && day(x.slice(0, 10)) && /^T([01]\d|2[0-3]):[0-5]\d(:\d\d)?\+09:00$/.test(x.slice(10)) && isFinite(Date.parse(x)); };
  var num8 = function (d) { return +d.replace(/-/g, ''); };
  /** 있어야 하는 항목 need · 있으면 모양이 맞아야 하는 항목 may(없거나 null 이면 그냥 뺌 — 0으로 읽지 않음). 적히지 않은 항목은 넘기지 않음 */
  function shape(x, need, may) {
    if (!obj(x)) return null; var o = {}, k;
    for (k in need) { if (!need[k](x[k])) return null; o[k] = x[k]; }
    for (k in may || {}) { if (x[k] === undefined || x[k] === null) continue; if (!may[k](x[k])) return null; o[k] = x[k]; }
    return o;
  }
  var soft = function (x, need, may) { return x === undefined || x === null ? null : shape(x, need, may); };
  var keep = function (a, f) { var o = []; for (var i = 0; i < a.length; i++) { var r = f(a[i]); if (r) o.push(r); } return o; };

  /* ---------- 거래 한 줄 ---------- */
  /** 매매 한 줄. 신고가면 이전 최고보다 높고 상승률이 그 금액과 맞아야, 내린 거래면 2년 최고와 하락률이 맞아야 함. 계약일은 자료 날짜보다 늦을 수 없음 */
  function deal(r, date, noCode) {
    var need = { d: str, a: str, b: str, ar: span(1, 2000), p: won, dt: ymd }; if (!noCode) { need.g = code; }
    var o = shape(r, need, { sd: txt, gn: txt, j: txt, f: floor, pm: won, pmd: ymd, up: rate, m2: won, m2d: ymd, dr: rate, sus: flag, thin: flag, x: flag, hi: flag, s: txt, pn: cnt, by: cnt });
    if (!o || o.dt > num8(date)) return null;
    if (o.up !== undefined && !(o.pm && o.p > o.pm && Math.abs((o.p / o.pm - 1) * 100 - o.up) < 0.11)) return null;
    if (o.dr !== undefined && !(o.m2 && Math.abs((o.p / o.m2 - 1) * 100 - o.dr) < 0.11)) return null;
    return o;
  }
  /** 지역 묶음(엔진 market_trades): 건수 사이 관계와 줄 수까지 */
  function block(c, date, isNew) {
    var o = shape(c, { n: cnt, nhi: cnt, nhix: cnt, ndrop: cnt, nsus: cnt, gn: cnt, hi: Array.isArray, drop: Array.isArray }); if (!o) return null;
    if (o.nhi > o.n || o.nhix > o.nhi || o.ndrop > o.n || o.nsus > o.ndrop || o.gn > o.n || (o.n > 0) !== (o.gn > 0)) return null;
    if (o.hi.length > o.nhi || o.drop.length > o.ndrop || (o.ndrop > 0) !== (o.drop.length > 0)) return null;
    if (isNew) { if (!Array.isArray(c.new) || c.new.length > o.n || (o.n > 0) !== (c.new.length > 0)) return null; o.new = keep(c.new, function (r) { return deal(r, date); }); }
    o.hi = keep(o.hi, function (r) { var x = deal(r, date); return x && x.up !== undefined ? x : null; }); o.drop = keep(o.drop, function (r) { var x = deal(r, date); return x && x.dr !== undefined ? x : null; });
    var hm = c.himax && o.nhi ? deal(c.himax, date) : null; if (hm && hm.up !== undefined) o.himax = hm;
    return o;
  }
  /** 자료 날짜: 진짜 날짜이고 오늘보다 뒤가 아니며, 만든 시각이 그 날짜와 같음 */
  var dated = function (j, td, noAt) { return obj(j) && day(j.date) && j.date <= td && (noAt || (at(j.at) && j.at.slice(0, 10) === j.date)); };

  /* ---------- 자료마다 ---------- */
  var READ = {
    /** 오늘 새로 신고된 거래. checked = 앞 자료와 견줘 본 것(아니면 0건을 '오늘 없음'이라고 할 수 없음) */
    today: function (j, td) {
      if (!dated(j, td) || typeof j.checked !== 'boolean' || !obj(j.by)) return null; var all = block(j.by.all, j.date, true); if (!all) return null;
      var by = { all: all }; for (var k in j.by) if (/^s\d\d$/.test(k)) { var b = block(j.by[k], j.date, true); if (!b || b.n > all.n || b.nhi > all.nhi || b.ndrop > all.ndrop) return null; by[k] = b; }
      return { date: j.date, at: j.at, checked: j.checked, by: by };
    },
    quiz: function (j, td) { if (!dated(j, td, true)) return null; var q = deal(j.q, j.date); return q ? { date: j.date, q: q } : null; },
    /** 아침 브리핑 전국 자료. 다시 확인하지 못해 예전 것을 이어 쓴 묶음(stale)은 오늘 숫자로 넘기지 않음 */
    market: function (j, td) {
      if (!dated(j, td) || !is(/^(ok|degraded)$/)(j.status)) return null; var kr = block(j.kr, j.date); if (!kr) return null;
      var o = { date: j.date, at: j.at, status: j.status, kr: j.status === 'ok' && !j.kr.stale ? kr : null, rise: [] }, b = soft(j.basis, { to: day }, { date: day, from: day }); if (b) o.basis = b;
      if (Array.isArray(j.rise)) o.rise = keep(j.rise, function (r) { return shape(r, { g: code, a: str, b: str, chg: rate, w: function (w) { return Array.isArray(w) && w.length >= 2 && w.every(function (x) { return Array.isArray(x) && str(x[0]) && span(1, 1e7)(x[1]) && cnt(x[2]); }); } }, { d: txt, sd: txt, py: span(1, 1000), hh: cnt, prev: rate, n3: cnt, low: cnt, t: txt }); });
      return o;
    },
    qa: function (j, td) { if (!dated(j, td) || !is(/^(normal|supplement|hold)$/)(j.mode) || (j.areas_fail !== undefined && !(Array.isArray(j.areas_fail) && j.areas_fail.every(function (x) { return code(x) || (pos(x) && code(String(x))); })))) return null; var o = { date: j.date, at: j.at, mode: j.mode }; if (j.areas_fail) o.areas_fail = j.areas_fail; return o; },
    /** 브리핑이 있는 지역 목록 */
    briefIndex: function (j, td) { if (!dated(j, td, true) || !Array.isArray(j.areas) || !j.areas.length || (j.n !== undefined && j.n !== j.areas.length)) return null; var a = keep(j.areas, function (x) { return shape(x, { g: code, name: str }); }); return a.length === j.areas.length ? { date: j.date, areas: a } : null; },
    /** 지역 하나. g = 달라고 한 지역 */
    brief: function (j, td, g) {
      if (!dated(j, td, true) || j.g !== g || !code(g) || !str(j.name) || !cnt(j.ntr) || !cnt(j.nhi) || !Array.isArray(j.trades) || !Array.isArray(j.rents) || !obj(j.win) || !str(j.sido) || !str(j.sd)) return null;
      var w = shape(j.win.t, {}, { from: day, to: day, st: is(/^(ok|part|fail|none)$/), none: bool, fresh: bool }); if (!w || (!w.to && !w.none) || (w.from && w.to && w.from > w.to) || (w.to && w.to > td)) return null;
      if (j.nhi > j.ntr || j.trades.length > j.ntr || (j.ntr > 0) !== (j.trades.length > 0)) return null;
      var o = { g: g, name: j.name, sido: j.sido, sd: j.sd, date: j.date, win: { t: w }, ntr: j.ntr, nhi: j.nhi };
      var wr = soft(j.win.r, {}, { from: day, to: day, st: txt, none: bool, fresh: bool }); if (wr) o.win.r = wr;
      o.trades = keep(j.trades, function (r) { return deal(r, j.date, true); });
      o.rents = keep(j.rents, function (r) { var x = shape(r, { d: str, a: str, b: str, ar: span(1, 2000), dt: ymd, dep: amt, mo: amt }, { j: txt, f: floor, ty: txt, pre: amt, jr: span(0, 1000), jn: cnt, up: rate }); return x && x.dt <= num8(j.date) ? x : null; });
      if (day(j.ref)) o.ref = j.ref;
      var t = soft(j.temp, { t: str, why: str, lm: is(/^20\d\d(0[1-9]|1[0-2])$/), asof: day }, { nm: txt, g: txt, url: txt, l: cnt }); if (t) o.temp = t;
      var m = soft(j.m30, { from: day, to: day, days: pos, base: pos, n: cnt, up: cnt, chg: rate }); if (m && m.up <= m.n && m.from <= m.to) o.m30 = m;
      if (obj(j.lines)) { o.lines = {}; for (var k in j.lines) { var l = shape(j.lines[k], {}, { fact: str, cmp: str, mean: str, so: str }); if (l) o.lines[k] = l; } }
      if (obj(j.rone)) { o.rone = {}; ['ws', 'wj'].forEach(function (q) { var r = soft(j.rone[q], { at: str, chg: rate }); if (r) o.rone[q] = r; }); }
      return o;
    },
    weekly: function (j, td) {
      if (!obj(j) || !is(/^\d{4}-\d\d$/)(j.w) || !day(j.from) || !day(j.to) || j.from > j.to || j.to > td || !is(/^(prov|final)$/)(j.status) || !obj(j.rows)) return null;
      var k = shape(j.rows['00'], { n: cnt }, { chg: rate, med: rate, np: cnt, line: str }); if (!k || (k.np !== undefined && k.np > k.n)) return null;
      var o = { w: j.w, from: j.from, to: j.to, status: j.status, rows: { '00': k } }; if (str(j.kr_line)) o.kr_line = j.kr_line; return o;
    },
    /** 모은 자료. 글 속 숫자가 그 자료의 숫자와 같아야 함 */
    stats: function (j, td) {
      var same = function (x, v) { return str(x) && !/실시간/.test(x) && x.replace(/,/g, '').indexOf(String(v)) >= 0; }, when = function (x) { return at(x) && x.slice(0, 10) <= td; };
      var cell = function (x, k) { if (!obj(x) || !pos(x[k]) || !same(x.text, x[k]) || (x.updated !== undefined && !when(x.updated))) return null; var o = { text: x.text }; if (x.updated) o.updated = x.updated; return o; };
      if (!obj(j) || j.v !== 1) return null; var tr = cell(j.trades, 'total'); if (!tr) return null;
      var o = { v: 1, trades: tr }, c = cell(j.complexes, 'n'), s = cell(j.stat_kinds, 'n'); if (c) o.complexes = c; if (s) o.stat_kinds = s;
      if (obj(j.period) && str(j.period.text)) o.period = { text: j.period.text }; if (str(j.note) && !/실시간/.test(j.note)) o.note = j.note;
      if (j.solved_show === true && cnt(j.solved) && j.solved >= 1000 && same(j.solved_text, j.solved)) { o.solved_show = true; o.solved = j.solved; o.solved_text = j.solved_text; }
      var t = soft(j.today_stat, { text: str, k: str }, { title: str, updated: when, date: day }); if (t && !/실시간/.test(t.text) && !(t.date > td)) { var b = soft(j.today_stat.basis, {}, { source: str, period: str, n_sgg: pos }); if (b) t.basis = b; o.today_stat = t; }
      return o;
    },
    /** 시장 온도. 단계 l 은 0~4 또는 '아직 없음'(null). 지역 한 곳이 틀리면 그곳만 뺌 */
    temp: function (j, td) {
      var ym = is(/^20\d\d(0[1-9]|1[0-2])$/), wd = function (x) { return shape(x, { wd: day }) !== null; };
      var one = function (r) { if (!obj(r) || r.l === undefined) return null; if (r.l === null) return str(r.nm) ? { nm: r.nm, l: null } : null; var o = shape(r, { nm: str, l: span(0, 4, true), why: str }, { lm: ym, wk: wd, rsd: wd }); if (o && o.wk) o.wk = { wd: o.wk.wd }; if (o && o.rsd) o.rsd = { wd: o.rsd.wd }; return o; };
      var pick = function (m, re) { var q = {}; for (var k in m) { var r = re.test(k) ? one(m[k]) : null; if (r) q[k] = r; } return q; };
      var o = shape(j, { asof: day, g: obj, sido: obj, kr: obj }, { lm: ym }); if (!o || o.asof > td) return null;
      o.kr = one(j.kr); if (!o.kr) return null; o.g = pick(j.g, /^\d{5}$/); o.sido = pick(j.sido, /^s\d\d$/); return o;
    }
  };
  /** 받은 것(j) → 통과한 자료 | null. td = 오늘(한국 날짜) */
  function read(kind, j, td, arg) { if (!READ[kind] || !day(td)) return null; try { return READ[kind](j, td, arg); } catch (e) { return null; } }
  var kst = function () { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); };
  /** 주소에서 받아 검사까지 → Promise<통과한 자료 | null>. null = 못 받았거나 모양이 틀림(어느 쪽이든 '없음'이 아님) */
  function load(kind, url, arg) { return fetch(url, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return j === null ? null : read(kind, j, kst(), arg); }).catch(function () { return null; }); }
  var API = { read: read, load: load, KINDS: Object.keys(READ) };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.JDJ_HOMEDATA = API;
})(typeof window !== 'undefined' ? window : globalThis);
