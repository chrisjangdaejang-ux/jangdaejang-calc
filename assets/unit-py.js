/* 면적당 가격 표기 한 곳 — 대표 12/26 13:03 '㎡당을 3.3제곱미터로 환산해서 표기할 수 있어? 고객들은 1평(3.3제곱미터)에 익숙하니 모든 자료를 그렇게 표기해 주면 훨씬 좋을 듯'
   원칙(메인 12/26):
   - 단가는 '3.3㎡당 ○○만 원'이 기본. 계산은 ㎡당 × 3.305785(PY) — 화면·AI 가 이 함수 하나를 써요.
   - 반올림: 3.3㎡당 값이 1만 원 이상이면 만 원 단위로 반올림(예: 1억 2,345만 원), 1만 원 미만이면 백 원 단위(예: 9,100원 — 관리비·임대료 원 단위).
   - 공식 자료가 ㎡당인 것(개별공시지가·상가 임대료 원/㎡·관리비 원/㎡ 등)은 '3.3㎡당 ○○' 뒤에 작게 '(㎡당 ○○원, 공식 기준)'을 남겨요(official).
   - 면적은 '84.9㎡(25.7평)'처럼 ㎡ 먼저, 평은 괄호(평 = ㎡ ÷ 3.305785, 소수 첫째).
   - 이름은 '평당' 대신 '3.3㎡당'(계량법 — 상거래 표기는 법정 단위). 사용자가 '평당'이라고 묻는 말은 그대로 알아들어요(이 파일은 보여 주는 글만).
   브라우저 window.JDJ_UNIT · node require(시험 tools/unit-py-test.js) */
(function (root) {
  'use strict';
  const PY = 400 / 121;
  const n0 = v => Math.round(v).toLocaleString('ko-KR');
  /** 만 원 → '1억 2,345만 원' / '9,500만 원' */
  function manWon(m) {
    m = Math.round(+m || 0); const neg = m < 0; m = Math.abs(m);
    const e = Math.floor(m / 1e4), r = m % 1e4, s = e && r ? `${e.toLocaleString('ko-KR')}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e.toLocaleString('ko-KR')}억 원` : `${r.toLocaleString('ko-KR')}만 원`;
    return (neg ? '-' : '') + s;
  }
  /** 원 → 반올림 규칙대로 글: 1만 원 이상 → 만 원 단위(manWon), 미만 → 백 원 단위 '9,100원' */
  function wonText(won) {
    const w = +won; if (!isFinite(w)) return '';
    if (Math.abs(w) >= 1e4) return manWon(Math.round(w / 1e4));
    return n0(Math.round(w / 100) * 100) + '원';
  }
  /** ㎡당(원) → 3.3㎡당(원, 반올림 전) */
  const pyWon = perM2Won => (+perM2Won || 0) * PY;
  /** ㎡당(만 원) → 3.3㎡당(만 원, 만 원 단위 반올림) */
  const pyMan = perM2Man => Math.round((+perM2Man || 0) * PY);
  /** ㎡당 값 → '3.3㎡당 ○○' 글. o: { man: true(입력이 만 원 단위) | false(원), official: true 면 '(㎡당 ○○원, 공식 기준)', label: false 면 앞의 '3.3㎡당 ' 빼고 값만 } */
  function per(v, o) {
    o = o || {}; if (v == null || !isFinite(+v) || +v <= 0) return '';
    const won = o.man ? +v * 1e4 : +v, py = won * PY;
    const main = (o.label === false ? '' : '3.3㎡당 ') + wonText(py);
    if (!o.official) return main;
    const m2 = won >= 1e4 && o.man ? manWon(Math.round(+v)) : n0(won) + '원';
    return `${main} (㎡당 ${m2}, 공식 기준)`;
  }
  /** 면적 ㎡ → '84.9㎡(25.7평)' (dec: ㎡ 소수 자리, 기본 그대로) */
  function area(m2, dec) {
    const a = +m2; if (!(a > 0)) return '';
    const s = dec != null ? a.toFixed(dec).replace(/\.0+$/, '') : String(Math.round(a * 100) / 100);
    return `${s}㎡(${(Math.round(a / PY * 10) / 10).toLocaleString('ko-KR')}평)`;
  }
  const API = { PY, manWon, wonText, pyWon, pyMan, per, area };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_UNIT = API;
})(typeof window !== 'undefined' ? window : globalThis);
