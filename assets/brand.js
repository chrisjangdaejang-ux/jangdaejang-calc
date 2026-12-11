/* 화면에 보이는 브랜드 이름 한 곳(대표 12/11 15:11): 비서 캐릭터 기본 이름은 여기 CHAR_NAME 한 줄만 바꾸면 전체에 반영돼요.
   - 이용자가 '비서 이름·움직임'에서 지어 준 이름이 있으면 그 이름이 먼저(그 기기에서만).
   - 이름 후보 '예보'는 상표 확인 전이라 아직 확정 아님 → 지금은 '집예보 비서' 유지.
   브라우저 window.JDJ_BRAND, node require 둘 다. */
(function (root) {
  'use strict';
  var BRAND = { CHAR_NAME: '집예보 비서' };
  if (typeof module !== 'undefined' && module.exports) module.exports = BRAND;
  else root.JDJ_BRAND = BRAND;
})(typeof window !== 'undefined' ? window : globalThis);
