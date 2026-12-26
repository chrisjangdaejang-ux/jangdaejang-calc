/* 건물 이름 괄호 속 사람 이름 숨기기 — 모든 화면 공용(지도·카드·검색·상세·내 비서 근거)
   국토교통부 실거래 원자료에는 단지 이름이 없는 건물이 '역삼동 000-0 업무시설 (홍길동)'처럼 '지번 + 용도 (건축주 이름)'으로 들어오는 일이 있어요.
   이름이 '동·리 지번 용도' 꼴이고 괄호 안이 한글 2~4자(사람 이름처럼 보임, '외 1인' 포함)일 때만 괄호를 뺍니다.
   '(가동)'·'(별관)'·'(상가)' 같은 건물 구분과 회사 이름('…개발'·'…건설'·'…신탁')은 그대로 둡니다. 원자료(공개 파일)는 바꾸지 않고 화면에 쓰기 직전에만 정리해요.
   브라우저: 공개 자료(JB.DATA + data/…) JSON 을 읽을 때 한 번에 정리(Response.json) — 화면마다 따로 고치지 않아도 같은 이름이 나옴.
   tools/nm-tidy-test.js 가 전국 표본(가린 것·둔 것)을 확인합니다. */
(function (root) {
  'use strict';
  var USE = '(?:제[12]종)?(?:근린생활시설|공동주택|업무시설|단독주택|다세대주택|연립주택|다가구주택|오피스텔|판매시설|숙박시설|근린생활)';
  /* 이름 = '동·리 지번 용도' 또는 용도만('공동주택/오피스텔') — 고유 이름이 없는 꼴 */
  var NM_RE = new RegExp('^((?:(?:[가-힣0-9]+(?:동|가|리|읍|면|로|길)\\s*)+\\d+(?:-\\d+)?\\s*' + USE + '|' + USE + '(?:\\s*\\/\\s*' + USE + ')*))\\s*\\((.+)\\)$');
  var PERSON = /^[가-힣]{2,4}(?:외\s*\d+\s*인)?$/;                 // 한글 2~4자(사람 이름처럼 보임, '외 1인' 포함)
  var CEO = /대표(?:이사)?\s*[가-힣]{2,4}\)?$/;                      // '(○○개발 대표이사 홍길동)' — 회사 이름 뒤 대표 이름
  var KEEP = /^(?:(?:[가-하]|에이|비|씨|디|일|이|삼|사|오)동|(?:별|신|본|구|후|전|남|북|동|서)관|상가|주택|빌라|아파트|다세대|다세대주택|연립|.*(?:개발|건설|산업|종합|신탁|회사|하우징|디앤씨|씨앤씨))$/;
  function tidyName(s) {
    if (typeof s !== 'string' || s.indexOf('(') < 0) return s;
    var t = s.trim(); if (t.charAt(t.length - 1) !== ')') return s;
    var m = NM_RE.exec(t); if (!m) return s;
    var inner = m[2].trim();
    return (PERSON.test(inner) && !KEEP.test(inner)) || CEO.test(inner) ? m[1] : s;
  }
  /** JSON 안의 문자열을 모두 훑어 정리(제자리에서 바꾸고 같은 객체를 돌려줌) */
  function tidyDoc(o, depth) {
    depth = depth || 0;
    if (!o || typeof o !== 'object' || depth > 12) return o;
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) { var v = o[i]; if (typeof v === 'string') { if (v.indexOf('(') >= 0) o[i] = tidyName(v); } else if (v && typeof v === 'object') tidyDoc(v, depth + 1); } return o; }
    for (var k in o) { if (!Object.prototype.hasOwnProperty.call(o, k)) continue; var w = o[k]; if (typeof w === 'string') { if (w.indexOf('(') >= 0) o[k] = tidyName(w); } else if (w && typeof w === 'object') tidyDoc(w, depth + 1); }
    return o;
  }
  var JB = (typeof window !== 'undefined' && window.JDJ_BASE) || (function (p) { var g = p.indexOf('/jangdaejang-calc/') === 0, b = { SITE: g ? '/jangdaejang-calc/' : '/', DATA: g ? '/jangdaejang-data/' : 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/' }; if (typeof window !== 'undefined') window.JDJ_BASE = b; return b; })((typeof location !== 'undefined' && location.pathname) || '/jangdaejang-calc/');
  var DATA_URL = { test: function (u) { try { return String(u || '').indexOf(new URL(JB.DATA + 'data/', root && root.location ? root.location.href : 'https://x.invalid/').href) === 0; } catch (e) { return false; } } };   // 공개 자료 주소(JB.DATA)만
  var API = { tidyName: tidyName, tidyDoc: tidyDoc, NM_RE: NM_RE, KEEP: KEEP, DATA_URL: DATA_URL };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) {
    root.JDJ_NMT = API;
    var R = root.Response;
    if (R && R.prototype && R.prototype.json && !R.prototype.json.__jdjNmt) {
      var orig = R.prototype.json;
      var patched = function () { var u = this.url || ''; var p = orig.apply(this, arguments); return DATA_URL.test(u) ? p.then(function (j) { try { return tidyDoc(j); } catch (e) { return j; } }) : p; };
      patched.__jdjNmt = 1; R.prototype.json = patched;
    }
  }
})(typeof window !== 'undefined' ? window : null);
