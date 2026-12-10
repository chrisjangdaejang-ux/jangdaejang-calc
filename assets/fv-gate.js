/* 미래가치 점수·순위 1차 공개 보류 스위치 — engine #60, 대표 2026-12-10 재확인 원문:
   "미래가치 점수와 순위는 어차피 미래예측이 2차에 출시 하기로 했으니까 그때 출시하는게 맞지않나? 미래예측을 제대로 못하는데 미래가치 점수와 순위를 어떻게 정할수있지?"
   PUBLIC=false 동안 1차 공개 화면에서 미래가치 순위 탭·단지별 순위·지도 미래가치 보기·점수 배지·홈 바로가기·비교/갈아타기 점수 줄을 숨겨요(코드·자료·계산은 그대로).
   대표 미리 보기: 주소 끝 ?preview=fv 로 한 번 열면 그 기기에서만 보여요(끄기 ?preview=off). 2차 출시 결정(독립 검증·대표 결정) 뒤 PUBLIC=true 한 줄로 켭니다.
   쓰는 법: 화면 칸에 data-fv 를 붙이면 꺼져 있을 때 숨김. 스크립트는 window.JDJ_FV_ON === true 일 때만 그림. 시험: tools/fv-gate-test.js · 화면 전수 점검 sweep 'fv-hidden' */
(function () {
  var PUBLIC = false, on = PUBLIC;
  try {
    var q = location.search;
    if (/[?&]preview=fv(&|$)/.test(q)) localStorage.setItem('jdj_fv_preview', '1');
    if (/[?&]preview=off(&|$)/.test(q)) localStorage.removeItem('jdj_fv_preview');
    on = on || localStorage.getItem('jdj_fv_preview') === '1';
  } catch (e) {}
  window.JDJ_FV_PUBLIC = PUBLIC; window.JDJ_FV_ON = on;
  if (on) return;
  document.documentElement.classList.add('fv-off');
  var s = document.createElement('style'); s.textContent = '.fv-off [data-fv]{display:none!important}';
  (document.head || document.documentElement).appendChild(s);
})();
