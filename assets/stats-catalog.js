/* 집예보 통계 모음(/stats/) 목록 — 대표 12/24 22:18 '집예보가 보유한 모든 통계를 고객들이 볼 수 있도록 카테고리도 눈에 잘 띄게'.
   여기에는 숫자를 적지 않아요. 항목 이름·쉬운 설명·종류·주제·지역 단위·출처·바로가기만 두고,
   ① 기준일은 공개 자료 파일에 적힌 실제 날짜를 그대로 읽어 만들고(dateOf),
   ② 화면이 따로 없던 통계(view)는 AI 비서 도구(assets/assistant-tools.js run)를 같은 인자로 불러 결과를 그대로 보여 줘요(callOf → stats-hub.js).
   브라우저 window.JDJ_STATS_CAT, node require 둘 다(시험: tools/stats-hub-test.js). */
(function (root) {
  'use strict';
  const KINDS = [
    ['all', '전체'], ['apt', '아파트'], ['offi', '오피스텔'], ['villa', '빌라'], ['house', '단독·다가구'],
    ['comm', '상가·건물'], ['land', '토지'], ['presale', '청약·분양']
  ];
  const TOPICS = [
    ['price', '시세·가격'], ['vol', '거래량'], ['jr', '전세가율'], ['rent', '전월세'], ['yield', '수익률'],
    ['sup', '공급·미분양'], ['cy', '청약·분양가'], ['pop', '인구·가구'], ['rate', '금리·대출'], ['dev', '개발·정비'], ['life', '생활·공매']
  ];
  const ALLK = ['apt', 'offi', 'villa', 'house', 'comm', 'land', 'presale'];
  const MOLIT = '국토교통부 실거래가 공개 자료';
  /* 항목: id · t 이름 · d 쉬운 설명 · k 종류 · tp 주제 · u 지역 단위 · src 출처 · dt 기준일 열쇠(dateOf) ·
     ml 지도 '지역 분석' 통계 층(assets/map-stats.js — 같은 숫자) · mk 지도 종류(상가·건물 bld · 토지 land 동 요약) ·
     go 바로가기(사이트 안 경로, {g}=시·군·구 코드 · {sdn}=시·도 이름 · {gn}=시·군·구 이름) 또는 v 화면에서 바로 보기(VIEWS) · need 'g' 지역이 있어야 열림 · tags 찾기 낱말 */
  const ITEMS = [
    /* 시세·가격 */
    { id: 'mine', t: '아파트 단지 시세·실거래', d: '단지를 고르면 평형별 최근 거래가·시세 흐름·전세가', k: ['apt'], tp: 'price', u: '단지', src: MOLIT, dt: 'tr:apt_trade', go: 'mine/', tags: '단지 시세 매매가 실거래가 아파트값' },
    { id: 'aptlist', t: '지역별 아파트 실거래가 목록', d: '시·군·구를 고르면 단지별 최근 거래가', k: ['apt'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:apt_trade', go: 'apt/', gog: 'apt/{g}/', tags: '구별 단지 목록' },
    { id: 'trend', t: '지역 아파트 값 흐름', d: '최근 30일 같은 단지·같은 평형 거래가 직전 3개월보다 얼마나 달라졌나 · 1년 전 대비', k: ['apt'], tp: 'price', u: '시·군·구', src: MOLIT + '(집예보 집계)', dt: 'brief', v: 'trend', need: 'g', tags: '오르나 내리나 상승 하락 집값 흐름' },
    { id: 'mapprice', t: '지역 아파트 가격 변화 지도', d: '구 전체 아파트 3.3㎡당 실거래 중간값이 1년·3년·5년·10년 동안 얼마나 변했는지', k: ['apt'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'rs:price', map: 'price', tags: '3.3㎡당 가격 지도 변동률' },
    { id: 'rix', t: '한국부동산원 아파트 매매·전세가격지수', d: '부동산원 표본 조사 지수가 1년 동안 얼마나 변했는지(매매·전세 따로)', k: ['apt'], tp: 'price', u: '시·군·구', src: '한국부동산원 전국주택가격동향조사', dt: '', v: 'rix', need: 'g', tags: '부동산원 지수 매매지수 전세지수 공식 통계', ml: 'rix' },
    { id: 'weekly', t: '주간 실거래 동향', d: '지난주 같은 집 직전 거래 대비 오르내림·거래 수·신고가 비율', k: ['apt'], tp: 'price', u: '전국·시·도·시·군·구', src: MOLIT + '(집예보 주간 계산)', dt: 'weekly', go: 'weekly/', tags: '주간 동향 지난주 신고가' },
    { id: 'temp', t: '시장 온도', d: '거래량·오른 거래·신고가·부동산원 수급지수로 본 우리 지역 5단계 분위기', k: ['apt'], tp: 'price', u: '전국·시·도·시·군·구', src: MOLIT + ' · 한국부동산원', dt: 'temp', go: 'temp/', gog: 'temp/?g={g}', tags: '분위기 과열 침체 수급', ml: 'temp' },
    { id: 'rank', t: '우리 구 아파트 순위', d: '구·단지별 가격·거래 순위', k: ['apt'], tp: 'price', u: '시·군·구·단지', src: MOLIT, dt: 'rs:price', go: 'rank/', tags: '비싼 단지 순위 랭킹' },
    { id: 'check', t: '매물 가격 확인', d: '보고 있는 매물 값이 최근 실거래보다 높은지·낮은지', k: ['apt'], tp: 'price', u: '단지', src: MOLIT, dt: 'tr:apt_trade', go: 'check/', tags: '호가 비싼가 적정가' },
    { id: 'villa', t: '빌라(연립·다세대) 시세', d: '건물별 최근 매매·전월세 실거래', k: ['villa'], tp: 'price', u: '시·군·구·건물', src: MOLIT, dt: 'tr:rh_trade', go: 'mine/?t=v', gog: 'mine/?t=v&vg={g}', tags: '다세대 연립 빌라값' },
    { id: 'villatr', t: '빌라 최근 실거래 목록', d: '시·군·구 빌라 매매 거래를 날짜순으로', k: ['villa'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:rh_trade', need: 'g', gog: 'trades/?k=villa&g={g}&gu={gn}', tags: '다세대 거래 목록' },
    { id: 'offi', t: '오피스텔 시세', d: '건물별 최근 매매·전월세 실거래', k: ['offi'], tp: 'price', u: '시·군·구·건물', src: MOLIT, dt: 'tr:offi_trade', go: 'mine/?t=o', gog: 'mine/?t=o&og={g}', tags: '오피스텔값' },
    { id: 'housetr', t: '단독·다가구 최근 실거래', d: '시·군·구 단독·다가구 매매 거래 목록(동·면적·가격)', k: ['house'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:sh_trade', need: 'g', gog: 'trades/?k=house&g={g}&gu={gn}', tags: '단독주택 다가구 주택 매매' },
    { id: 'comm', t: '상가·건물 시세', d: '구분상가·사무실·통건물 최근 거래와 3.3㎡당 가격', k: ['comm'], tp: 'price', u: '시·군·구·건물', src: MOLIT, dt: 'tr:nrg_trade', go: 'mine/?t=c', gog: 'mine/?t=c&cg={g}&ck=c', tags: '상가 빌딩 꼬마빌딩 사무실 상업용', mk: 'bld' },
    { id: 'commlist', t: '지역별 상가·건물 실거래가', d: '시·군·구 상가·건물 거래 요약', k: ['comm'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:nrg_trade', go: 'comm/', gog: 'comm/{g}/', tags: '상업업무용 거래', mk: 'bld' },
    { id: 'factory', t: '공장·창고 최근 실거래', d: '시·군·구 공장·창고 매매 거래 목록', k: ['comm', 'land'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:indu_trade', need: 'g', gog: 'trades/?k=indu&g={g}&gu={gn}', tags: '공장 창고 산업용', mk: 'bld' },
    { id: 'land', t: '토지 실거래·땅 위험 신호', d: '주변 땅 거래가와 기획부동산 위험 신호 점검', k: ['land'], tp: 'price', u: '시·군·구·필지', src: MOLIT, dt: 'tr:land_trade', go: 'land/', gog: 'land/?c={g}', tags: '땅값 토지 지목 기획부동산', mk: 'land' },
    { id: 'landtr', t: '토지 최근 실거래 목록', d: '시·군·구 땅 거래를 날짜순으로(지목·면적·가격)', k: ['land'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:land_trade', need: 'g', gog: 'trades/?k=land&g={g}&gu={gn}', tags: '땅 거래 목록', mk: 'land' },
    { id: 'parcel', t: '공시지가·개별주택가격·토지이용계획', d: '주소(지번)로 그 땅의 공적 가격과 용도지역 확인', k: ['land', 'house'], tp: 'price', u: '필지', src: '국토교통부 공시가격 · 토지이음', dt: '', go: 'parcel/', tags: '공시지가 개별공시지가 공시가격 용도지역' },
    { id: 'presaletr', t: '분양권·입주권 최근 실거래', d: '시·군·구 분양권·입주권 전매 거래 목록', k: ['presale'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:silv_trade', need: 'g', gog: 'trades/?k=presale&g={g}&gu={gn}', tags: '분양권 입주권 전매 웃돈 프리미엄' },
    { id: 'trades', t: '최근 실거래 전체 보기', d: '아파트·빌라·오피스텔·단독·상가·토지·분양권 등 13종 거래 목록', k: ALLK, tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:apt_trade', need: 'g', gog: 'trades/?k=apt&g={g}&gu={gn}', tags: '실거래 목록 거래 내역' },
    { id: 'factors', t: '집값 요인 성적표', d: '역세권·학군·재건축 같은 조건이 실제로 얼마나 더 올랐는지', k: ['apt'], tp: 'price', u: '전국', src: MOLIT + '(집예보 연구)', dt: '', go: 'factors/', tags: '요인 역세권 학군 연구' },
    { id: 'lab', t: '집예보 연구소', d: '공개 자료로 직접 계산한 부동산 연구 모음', k: ALLK, tp: 'price', u: '전국', src: '공공 통계(연구마다 출처 표시)', dt: '', go: 'lab/', tags: '연구 리포트 분석' },
    /* 거래량 */
    { id: 'vol', t: '종류별 거래량(12종)', d: '아파트·빌라·단독·오피스텔·상가·건물·공장·토지·분양권 등 최근 1·3·6·12개월 계약 건수와 1년 전 비교', k: ALLK, tp: 'vol', u: '시·군·구', src: MOLIT, dt: 'tr:apt_trade', go: '#tradeTitle', tags: '거래 건수 거래량 월별' },
    { id: 'mapvol', t: '아파트 거래량 지도', d: '최근 1년 아파트 매매 건수와 그 전 1년 대비 증감', k: ['apt'], tp: 'vol', u: '시·군·구', src: MOLIT, dt: 'rs:price', map: 'vol', tags: '거래 늘어난 곳 줄어든 곳' },
    { id: 'out', t: '외지인 매입 비율', d: '아파트를 산 사람 중 다른 시·군·구에 사는 사람 비율', k: ['apt'], tp: 'vol', u: '시·군·구', src: '한국부동산원 매입자 거주지별 거래', dt: 'rs:out', map: 'out', tags: '외지인 원정 투자' },
    /* 전세가율 */
    { id: 'mapjr', t: '아파트 전세가율 지도', d: '집값 대비 전셋값 비율을 지역별 색으로', k: ['apt'], tp: 'jr', u: '시·군·구', src: MOLIT, dt: 'rs:price', map: 'jr', tags: '전세가율 갭' },
    { id: 'lease_apt', t: '아파트 전세가율·월세 수익률', d: '최근 1년 매매·전세·월세 중간값, 같은 단지끼리 짝지은 전세가율과 단순 수익률', k: ['apt'], tp: 'jr', u: '시·군·구', src: MOLIT, dt: 'tr:apt_rent', v: 'lease_apt', need: 'g', tags: '전세가율 갭투자 월세 수익률', ml: 'jr' },
    { id: 'lease_villa', t: '빌라 전세가율·월세 수익률', d: '최근 1년 빌라 매매·전세·월세 중간값, 같은 건물끼리 짝지은 전세가율과 단순 수익률', k: ['villa'], tp: 'jr', u: '시·군·구', src: MOLIT, dt: 'tr:rh_rent', v: 'lease_villa', need: 'g', tags: '빌라 전세가율 깡통 갭 수익률', ml: 'vjr' },
    { id: 'lease_house', t: '단독·다가구 수익률 어림', d: '최근 단독·다가구 매매마다 그 동네 월세 시세 × 건물 면적으로 어림한 연 수익률(총수익률·보증금을 뺀 실투자 기준) 가운데값', k: ['house'], tp: 'yield', u: '시·군·구', src: MOLIT + '(집예보 집계)', dt: 'tr:sh_rent', v: 'lease_house', need: 'g', tags: '다가구 단독 다가구주택 원룸건물 수익률 임대 수익 월세 수익 건물 투자' },
    { id: 'lease_offi', t: '오피스텔 전세가율·월세 수익률', d: '최근 1년 오피스텔 매매·전세·월세 중간값, 같은 건물끼리 짝지은 전세가율과 단순 수익률', k: ['offi'], tp: 'yield', u: '시·군·구', src: MOLIT, dt: 'tr:offi_rent', v: 'lease_offi', need: 'g', tags: '오피스텔 수익률 임대 수익 월세', ml: 'ojr' },
    /* 전월세 */
    { id: 'jeonse', t: '전월세 시세·지역 흐름', d: '아파트·빌라·오피스텔·단독·다가구 전세·월세 실거래 중간값과 흐름', k: ['apt', 'villa', 'offi', 'house'], tp: 'rent', u: '시·군·구·동', src: MOLIT, dt: 'tr:apt_rent', go: 'jeonse/', gog: 'jeonse/?k=a&g={g}', tags: '전세 월세 보증금 전셋값' },
    { id: 'hrent', t: '단독·다가구 전월세', d: '동별 단독·다가구 전세·월세 계약', k: ['house'], tp: 'rent', u: '시·군·구·동', src: MOLIT, dt: 'tr:sh_rent', go: 'jeonse/?k=d', gog: 'jeonse/?k=d&g={g}', tags: '다가구 원룸 전세 월세' },
    { id: 'oneroom', t: '원룸·투룸 월세·전세 시세', d: '빌라·오피스텔 원룸(33㎡ 이하)·투룸 신규 계약 중간값', k: ['villa', 'offi'], tp: 'rent', u: '시·군·구·동', src: MOLIT, dt: 'tr:rh_rent', go: 'oneroom/', gog: 'oneroom/?g={g}', tags: '원룸 투룸 자취 월세' },
    { id: 'jacc', t: '전세보증 사고', d: '전세금 반환보증 사고 건수·금액·사고율', k: ['apt', 'villa', 'offi', 'house'], tp: 'rent', u: '시·군·구', src: '주택도시보증공사(HUG)', dt: 'more:jacc', v: 'jacc', need: 'g', tags: '전세사기 보증 사고 깡통전세 HUG', ml: 'jacc' },
    { id: 'jsafe', t: '전세 안전 점검', d: '보증금이 안전한지 · 2년 뒤 깡통전세 가능성', k: ['apt', 'villa', 'offi', 'house'], tp: 'rent', u: '집 한 채', src: MOLIT + ' · 공시가격', dt: '', go: 'jeonse/safety/', tags: '깡통전세 확률 보증금 안전' },
    /* 수익률 */
    { id: 'commmkt', t: '상가·오피스 공실률·임대료·수익률·가게 수', d: '한국부동산원 분기 조사 상권별 공실률·㎡당 임대료·소득수익률 · 서울 상권 매출 변화 · 지금 영업 중인 가게 수와 업종 구성 · 근무지 기준 취업자', k: ['comm'], tp: 'yield', u: '시·군·구·상권', src: '한국부동산원 상업용부동산 임대동향 · 소상공인시장진흥공단 상가정보 · 통계청 지역별고용조사', dt: '', v: 'commmkt', need: 'g', tags: '공실률 임대료 상가 수익률 상권 가게 점포 업종 상가업소 취업자 일자리 매출', ml: 'cvac' },
    /* 공급·미분양 */
    { id: 'supply', t: '지역 공급(입주 예정·신축 현장·LH 공고)', d: '앞으로 입주할 세대 · 짓고 있는 신축 현장 · 접수 중인 LH 공고', k: ['apt', 'villa', 'offi'], tp: 'sup', u: '시·군·구', src: '청약홈 · 건축 인허가 · LH', dt: 'rs:sup', v: 'supply', need: 'g', tags: '입주 물량 공급 신축 LH 인허가 건축허가 착공 준공 사용승인 신축현장 LH임대 행복주택 국민임대 매입임대 공공임대', ml: 'nb' },
    { id: 'mapsup', t: '입주 예정 물량 지도', d: '앞으로 3년 안에 입주할 아파트 세대(분양 공고 기준)', k: ['apt'], tp: 'sup', u: '시·군·구', src: '청약홈 분양 모집공고', dt: 'rs:sup', map: 'sup', tags: '입주 물량 공급 폭탄' },
    { id: 'uns', t: '미분양 지도', d: '분양하고 아직 안 팔린 집 · 다 짓고도 안 팔린 집', k: ['apt', 'presale'], tp: 'sup', u: '시·군·구', src: '국토교통부 미분양주택현황', dt: 'rs:uns', map: 'uns', tags: '미분양 악성 준공후' },
    { id: 'bunyang', t: '분양 일정·공급 지도', d: '분양 예정·청약 중·입주 예정 단지를 지도와 목록으로', k: ['presale'], tp: 'sup', u: '시·도·시·군·구', src: '청약홈 공고', dt: 'cyn', go: 'bunyang/', tags: '분양 예정 일정 입주 예정' },
    /* 청약·분양가 */
    { id: 'cy', t: '청약 공고·분양가', d: '단지별 분양가·청약 일정·주택형', k: ['presale'], tp: 'cy', u: '단지', src: '청약홈 공고', dt: 'cyn', go: 'cy/', tags: '청약 공고 분양가 모집공고' },
    { id: 'cyrate', t: '청약 공고별 1순위 평균 경쟁률', d: '1순위 접수가 끝난 공고마다 접수 건수 ÷ 일반공급 세대(당첨 발표 전에도 볼 수 있어요)', k: ['presale'], tp: 'cy', u: '단지', src: '청약홈 청약접수 경쟁률', dt: 'cyr', go: 'cy/', tags: '경쟁률 몇 대 1 청약 접수 결과 1순위' },
    { id: 'cyscore', t: '지역 청약 당첨 가점', d: '최근 청약 단지별 당첨 가점 최저~최고·평균·경쟁률', k: ['presale'], tp: 'cy', u: '시·도', src: '청약홈 당첨 결과', dt: 'cys', v: 'cyscore', need: 'g', tags: '당첨 가점 커트라인 경쟁률 몇 점', ml: 'cy' },
    { id: 'cysp', t: '특별공급 유형별 신청·경쟁률', d: '단지·주택형마다 신혼부부·생애최초·다자녀·노부모 부양·기관추천 등 특별공급 공급 세대와 신청 건수(청약홈 공개 값 그대로)', k: ['presale'], tp: 'cy', u: '단지', src: '청약홈 특별공급 신청현황', dt: '', v: 'cysp', need: 'g', tags: '특별공급 특공 신혼부부 생애최초 다자녀 노부모 신생아 기관추천 신청 경쟁률 몇 대 1' },
    { id: 'chungyak', t: '청약 가점 계산·과거 당첨 가점 비교', d: '내 가점 계산과 비슷한 단지의 지난 당첨 가점', k: ['presale'], tp: 'cy', u: '시·도·단지', src: '청약홈 당첨 결과', dt: 'cys', go: 'chungyak/', tags: '가점 계산 청약 점수' },
    { id: 'bp', t: '민간아파트 평균 분양가', d: '시·도 ㎡당·3.3㎡당 평균 분양가와 1년 전 비교', k: ['presale', 'apt'], tp: 'cy', u: '시·도', src: '주택도시보증공사(HUG) 분양가격 동향', dt: 'more:bp', v: 'bp', need: 'g', tags: '분양가 3.3㎡당 분양가격', ml: 'bp' },
    /* 인구·가구 */
    { id: 'hh', t: '1·2인 세대 비중', d: '주민등록 세대 중 혼자·둘이 사는 세대 비율', k: ALLK, tp: 'pop', u: '시·군·구', src: '행정안전부 주민등록 세대', dt: 'more:hh', v: 'hh', need: 'g', tags: '1인 가구 세대 구성 인구', ml: 'hh' },
    { id: 'age', t: '지은 지 30년 넘은 집', d: '전체 주택 중 30년 넘은 노후 주택 비율', k: ['apt', 'villa', 'house'], tp: 'pop', u: '시·군·구', src: '통계청 인구주택총조사', dt: 'more:age', v: 'age', need: 'g', tags: '노후도 노후 주택 구축 재건축', ml: 'age' },
    { id: 'vac', t: '빈집 비율', d: '사람이 살지 않는 주택 비율', k: ['apt', 'villa', 'house'], tp: 'pop', u: '시·군·구', src: '통계청 인구주택총조사', dt: 'more:vac', v: 'vac', need: 'g', tags: '빈집 공가 미거주', ml: 'vac' },
    { id: 'com', t: '출퇴근·통학 지역', d: '같은 시·군·구 안 · 다른 시·군·구 · 다른 시·도로 다니는 사람 비율', k: ALLK, tp: 'pop', u: '시·군·구', src: '통계청 인구주택총조사', dt: 'more:com', v: 'com', need: 'g', tags: '통근 직주근접 출퇴근', ml: 'com' },
    { id: 'pop', t: '인구 이동(30~40대·65세 이상·순이동)', d: '30~40대 인구가 얼마나 늘고 줄었는지 · 65세 이상 비중 · 최근 1년 전입에서 전출을 뺀 사람 수', k: ALLK, tp: 'pop', u: '시·군·구', src: '통계청 국내인구이동 · 행정안전부 주민등록인구', dt: '', v: 'pop', need: 'g', tags: '인구 전입 전출 순이동 고령화 30대 40대 젊은층', ml: 'pop' },
    { id: 'buyer', t: '아파트를 산 사람(사는 곳·나이)', d: '최근 6개월 아파트를 산 사람 중 다른 시·군·구·다른 시·도에 사는 사람, 20~30대 비중', k: ['apt'], tp: 'vol', u: '시·군·구', src: '한국부동산원 매입자 거주지·연령대별 거래', dt: '', v: 'buyer', need: 'g', tags: '외지인 원정 투자 매수자 연령 2030 영끌', ml: 'buyer' },
    { id: 'inc', t: '근로자 1인당 평균 급여', d: '그 시·군·구에 사는 근로자 한 사람의 연간 평균 급여(연말정산)', k: ALLK, tp: 'pop', u: '시·군·구', src: '국세청 근로소득 연말정산(KOSIS)', dt: '', v: 'inc', need: 'g', tags: '소득 연봉 급여 근로소득 부자 동네', ml: 'inc' },
    { id: 'own', t: '무주택·다주택 가구 비중', d: '가구 중 집이 없는 가구 · 1채 · 2채 · 3채 이상 가진 가구 비율(거주지 기준)', k: ['apt', 'villa', 'offi', 'house'], tp: 'pop', u: '시·군·구', src: '통계청 주택소유통계', dt: 'more:own', v: 'own', need: 'g', tags: '무주택 다주택 유주택 주택소유 자가 집없는 집있는 2주택 3주택 1주택 가구', ml: 'own' },
    { id: 'live', t: '서울 생활인구(낮·밤 사람 수)', d: '서울 자치구에 실제로 머문 사람 수 — 평일·주말 하루 평균·낮(9~18시)·밤(0~6시)·가장 많은 시각(서울시·KT 통신 자료 추정)', k: ALLK, tp: 'pop', u: '서울 자치구', src: '서울 열린데이터광장 행정동 단위 생활인구', dt: 'wide:live', v: 'live', need: 'g', tags: '생활인구 유동인구 낮인구 밤인구 상주인구 사람 많은 곳 상권 서울', ml: 'live' },
    /* 금리·대출 */
    { id: 'hai', t: '주택구입부담지수', d: '중간 소득 가구가 중간 가격 집을 표준 대출로 살 때 소득 대비 상환 부담(100 = 소득의 약 25%를 원리금 갚는 데 씀) · 분기', k: ['apt', 'villa', 'house'], tp: 'rate', u: '전국·시·도', src: '한국주택금융공사 주택구입부담지수(KOSIS)', dt: 'wide:hai', v: 'hai', tags: '주택구입부담지수 구입부담 k-hai hai 내집마련 부담 소득 대비 집값 대출 상환 부담' },
    { id: 'loan', t: '주택담보대출 한도·은행 금리', d: '내 조건 대출 한도와 은행별 공시 금리 범위', k: ['apt', 'villa', 'offi', 'house'], tp: 'rate', u: '전국(은행별)', src: '금융감독원 금융상품한눈에 · 한국주택금융공사', dt: 'loan', go: 'loan/', tags: '주담대 금리 대출 한도 DSR LTV 기준금리' },
    { id: 'refi', t: '대출 갈아타기 손익', d: '중도상환수수료까지 넣은 이자 절약액', k: ['apt', 'villa', 'offi', 'house'], tp: 'rate', u: '전국(은행별)', src: '금융감독원 금융상품한눈에', dt: 'loan', go: 'loan/refi/', tags: '대환 갈아타기 금리' },
    /* 개발·정비 */
    { id: 'mapdev', t: '정비사업 구역 수 지도', d: '재개발·재건축·주거환경개선 구역 수', k: ['apt', 'villa', 'house'], tp: 'dev', u: '시·군·구', src: '국토교통부 전국 도시정비사업 통합 자료', dt: 'rs:dev', map: 'dev', tags: '재개발 재건축 정비구역' },
    { id: 'zones', t: '재개발·재건축 구역 목록', d: '구역별 단계·고시·사업 정보', k: ['apt', 'villa', 'house'], tp: 'dev', u: '구역', src: '국토교통부·서울시 등 정비사업 현황', dt: 'rs:dev', go: 'villa/z/', tags: '구역 단계 조합 사업시행' },
    { id: 'zonemap', t: '재개발·재건축 구역 지도', d: '단계 이력과 착공까지 남은 기간', k: ['apt', 'villa', 'house'], tp: 'dev', u: '구역', src: '국토교통부·서울시 등 정비사업 현황', dt: 'rs:dev', go: 'villa/zone/', tags: '구역 지도 경계' },
    { id: 'devmap', t: '개발·교통 계획 지도', d: '철도·도로·개발 계획의 단계와 공식 목표 시기', k: ALLK, tp: 'dev', u: '사업', src: '국토교통부·지자체 공식 발표', dt: 'devmap', devmap: 1, tags: '철도 GTX 지하철 개발 호재 교통' },
    { id: 'cci', t: '건설공사비지수', d: '집 짓는 공사비가 1년 전보다 얼마나 올랐는지(재건축 분담금에 영향)', k: ['apt', 'villa', 'house', 'comm'], tp: 'dev', u: '전국', src: '한국건설기술연구원(KOSIS)', dt: 'wide:cci', v: 'cci', tags: '공사비 건축비 분담금' },
    { id: 'kicox', t: '산업단지 현황', d: '국가·일반·도시첨단·농공단지 수와 분양·미분양 면적', k: ['land', 'comm'], tp: 'dev', u: '전국', src: '한국산업단지공단', dt: 'wide:kicox', v: 'kicox', tags: '산단 공장 일자리' },
    /* 생활·공매 */
    { id: 'life', t: '학교·역·생활 편의(단지별)', d: '배정 초등학교·가까운 역·버스정류장·학원·병원·공원·대형마트·관리비·단지 시설', k: ['apt'], tp: 'life', u: '단지', src: '학교알리미 · 도시철도 역사 · 국토교통부 버스정류장 · K-apt 등', dt: '', go: 'mine/', tags: '학군 학교 역세권 지하철 관리비 학원 병원 버스 버스정류장 정류장 마트 대형마트 백화점 단지시설' },
    { id: 'retire', t: '은퇴 후 살 곳 비교', d: '주택연금 기준·병원·공원·장보기', k: ['apt'], tp: 'life', u: '시·군·구', src: '공공 생활 자료', dt: '', go: 'retire/', tags: '은퇴 노후 병원 공원' },
    { id: 'food', t: '음식점·카페 개업·폐업', d: '그 시·군·구에서 새로 문을 연(인허가) 음식점·카페와 문을 닫은 곳의 수 — 자료가 있는 달만, 폐업 자료가 없는 곳은 없다고 밝혀요', k: ['comm'], tp: 'life', u: '시·군·구', src: '행정안전부 지방행정 인허가(일반음식점·휴게음식점)', dt: '', v: 'food', need: 'g', tags: '음식점 카페 식당 개업 폐업 창업 상권 장사' },
    { id: 'air', t: '미세먼지 측정값(가까운 측정소)', d: '그 지역에서 가까운 측정소의 미세먼지(PM10)·초미세먼지(PM2.5) 측정값과 등급 — 한국환경공단 값 그대로', k: ALLK, tp: 'life', u: '측정소', src: '한국환경공단 에어코리아(공공누리 제3유형)', dt: '', v: 'air', ml: 'air', need: 'g', tags: '미세먼지 초미세먼지 공기 대기오염 환경 PM2.5' },
    { id: 'ride', t: '지하철역 월 승하차 인원', d: '서울 열린데이터에 실린 지하철역(서울 시내와 1·4호선 등 수도권 일부 구간)마다 한 달 동안 타고 내린 사람 수(최근 3달 · 1년 전 같은 달) — 서울시 공개 값 그대로', k: ALLK, tp: 'life', u: '역', src: '서울 열린데이터광장 지하철 역별 승하차 인원', dt: '', v: 'ride', ml: 'ride', need: 'st', tags: '지하철 승하차 승차 하차 역 이용객 승객 유동인구 역세권' },
    { id: 'nonres', t: '건물(통건물·꼬마빌딩) 비싼 거래 순위', d: '그 시·군·구에서 거래가가 높았던 통건물·꼬마빌딩 매매 거래(최근 신고분)', k: ['comm'], tp: 'price', u: '시·군·구', src: MOLIT, dt: 'tr:nrg_trade', v: 'nonres', need: 'g', tags: '건물 빌딩 꼬마빌딩 통건물 비싼 거래 순위 랭킹 상업용', mk: 'bld' },
    { id: 'onbid', t: '공매 물건(온비드)', d: '우리 지역 입찰 중·예정 공매 공고 수 — 지도 지역 분석의 공매 물건 층', k: ALLK, tp: 'life', u: '시·군·구', src: '한국자산관리공사 온비드', dt: 'onbid', map: 'onbid', tags: '공매 경매 온비드 압류' }
  ];
  /* 화면에서 바로 보는 통계 → AI 비서 도구 한 번(인자는 비서와 같은 모양). r = { code, gn 시·군·구 이름, sdn 시·도 이름, sds 시·도 약칭 } */
  const VIEWS = {
    trend: { tool: 'price_trend', args: r => ({ region: (r.sds + ' ' + r.gn).trim() }) },
    lease_apt: { tool: 'region_lease', args: r => ({ kind: 'apt', region: (r.sds + ' ' + r.gn).trim() }) },
    lease_villa: { tool: 'region_lease', args: r => ({ kind: 'villa', region: (r.sds + ' ' + r.gn).trim() }) },
    lease_offi: { tool: 'region_lease', args: r => ({ kind: 'offi', region: (r.sds + ' ' + r.gn).trim() }) },
    jacc: { tool: 'region_stats', args: r => ({ topic: 'jacc', code: r.code }) },
    commmkt: { tool: 'comm_market', args: r => ({ code: r.code }) },
    supply: { tool: 'supply_info', args: r => ({ code: r.code }) },
    cyscore: { tool: 'cy_scores', args: r => ({ region: r.sdn }) },
    bp: { tool: 'region_stats', args: r => ({ topic: 'bp', code: r.code }) },
    hh: { tool: 'region_stats', args: r => ({ topic: 'hh', code: r.code }) },
    age: { tool: 'region_stats', args: r => ({ topic: 'age', code: r.code }) },
    vac: { tool: 'region_stats', args: r => ({ topic: 'vac', code: r.code }) },
    com: { tool: 'region_stats', args: r => ({ topic: 'com', code: r.code }) },
    own: { tool: 'region_stats', args: r => ({ topic: 'own', code: r.code }) },
    live: { tool: 'public_stats', args: r => ({ topic: 'live', code: r.code }) },
    hai: { tool: 'public_stats', args: r => (r.sds ? { topic: 'hai', region: r.sds } : { topic: 'hai' }) },
    cysp: { tool: 'cy_special', args: r => ({ region: r.gn || r.sds || '' }) },
    rix: { tool: 'region_stats', args: r => ({ topic: 'rix', code: r.code }) },
    pop: { tool: 'region_stats', args: r => ({ topic: 'pop', code: r.code }) },
    buyer: { tool: 'region_stats', args: r => ({ topic: 'buyer', code: r.code }) },
    inc: { tool: 'region_stats', args: r => ({ topic: 'inc', code: r.code }) },
    cci: { tool: 'public_stats', args: () => ({ topic: 'cci' }) },
    food: { tool: 'public_stats', args: r => ({ topic: 'food', code: r.code }) },
    air: { tool: 'public_stats', args: r => ({ topic: 'air', code: r.code }) },
    kicox: { tool: 'public_stats', args: () => ({ topic: 'kicox' }) },
    lease_house: { tool: 'region_lease', kind: 'house', args: r => ({ kind: 'house', region: (r.sds + ' ' + r.gn).trim() }) },
    nonres: { tool: 'nonres_rank', args: r => ({ kind: 'building', region: (r.sds + ' ' + r.gn).trim() }) },
    /* 역 이름(r.st)은 찾기 칸에서 읽은 것 — '강남역'이면 '강남' */
    ride: { tool: 'public_stats', args: r => (r.st ? { topic: 'ride', station: String(r.st).slice(0, 20) } : { topic: 'ride' }) }
  };
  /** 지금 AI 도구가 받는 항목만(예: 단독·다가구 수익률은 region_lease 가 kind house 를 받을 때부터) */
  function usable(it, TOOLS) {
    if (!it.v) return true;
    const V = VIEWS[it.v], T = TOOLS && V && TOOLS[V.tool];
    if (!T) return false;
    if (V.kind) { const s = T.args && T.args.kind; return !!(s && (s.opts || []).indexOf(V.kind) >= 0); }
    return true;
  }
  function callOf(id, r) { const V = VIEWS[id]; if (!V) return null; return { tool: V.tool, args: V.args(r || {}) }; }

  /* ---------- 찾기·고르기 ---------- */
  const clean = s => String(s || '').toLowerCase().replace(/[\s·,./()\-]/g, '');
  const kindName = k => (KINDS.find(x => x[0] === k) || [])[1] || '';
  const topicName = k => (TOPICS.find(x => x[0] === k) || [])[1] || '';
  /** 종류(all 이면 전부)·주제(all 이면 전부)·찾는 말(낱말마다 이름·설명·낱말·종류·주제 중 하나에 들어 있어야) */
  function filter(list, o) {
    o = o || {};
    const words = String(o.q || '').trim().split(/\s+/).map(clean).filter(Boolean);
    return list.filter(it => (!o.kind || o.kind === 'all' || it.k.indexOf(o.kind) >= 0) && (!o.topic || o.topic === 'all' || it.tp === o.topic)
      && words.every(w => clean([it.t, it.d, it.tags, it.u, topicName(it.tp), it.k.map(kindName).join(' ')].join(' ')).indexOf(w) >= 0));
  }
  function counts(list) {
    const c = { all: list.length };
    KINDS.slice(1).forEach(([k]) => { c[k] = list.filter(it => it.k.indexOf(k) >= 0).length; });
    return c;
  }

  /* ---------- 바로가기 ---------- */
  /** 사이트 안 경로(앞에 ../ 붙이는 건 화면). 지역이 필요한데 없으면 '' · r 지역, geo assets/map-geo.json */
  function hrefOf(it, r, geo) {
    const g = r && /^\d{5}$/.test(String(r.code || '')) ? String(r.code) : '';
    if (it.v) return '';
    if (it.map) {
      const q = new URLSearchParams({ m: 'reg', ri: it.map });
      if (g) { q.set('rg', g); const c = geo && geo.sgg && geo.sgg[g]; if (Array.isArray(c) && c.length >= 2 && c.slice(0, 2).every(Number.isFinite)) { q.set('lng', c[0]); q.set('lat', c[1]); q.set('z', '12'); } }
      return 'map/?' + q;
    }
    if (it.devmap) {
      const q = new URLSearchParams({ fu: '1' }), c = g && geo && geo.sgg && geo.sgg[g];
      if (Array.isArray(c) && c.length >= 2 && c.slice(0, 2).every(Number.isFinite)) { q.set('lng', c[0]); q.set('lat', c[1]); q.set('z', '12'); }
      return 'map/?' + q;
    }
    if (g && it.gog) return it.gog.replace('{g}', g).replace('{gn}', encodeURIComponent(r.gn || '')).replace('{sdn}', encodeURIComponent(r.sdn || ''));
    if (it.need === 'g' && !g) return '';
    return it.go || '';
  }

  /** 통계 모음 카드의 '지도로 보기'(대표 12/25 08:18 '모든 통계가 지도로도') — 지도 층·지도 종류가 있는 항목만, 없으면 '' */
  function mapHrefOf(it, r, geo) {
    const g = r && /^\d{5}$/.test(String(r.code || '')) ? String(r.code) : '', c = g && geo && geo.sgg && geo.sgg[g];
    const at = q => { if (Array.isArray(c) && c.length >= 2 && c.slice(0, 2).every(Number.isFinite)) { q.set('lng', c[0]); q.set('lat', c[1]); q.set('z', it.mk ? '13' : '12'); } return q; };
    if (it.mk) return 'map/?' + at(new URLSearchParams({ kd: it.mk }));
    const ri = it.ml || it.map; if (!ri) return '';
    const q = new URLSearchParams({ m: 'reg', ri }); if (g) q.set('rg', g);
    return 'map/?' + at(q);
  }

  /* ---------- 기준일(실제 자료 날짜) ---------- */
  const ymKo = ym => /^\d{6}$/.test(String(ym)) ? `${String(ym).slice(0, 4)}년 ${+String(ym).slice(4)}월` : '';
  const dayKo = d => { const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(String(d || '')); return m ? `${m[1]}년 ${+m[2]}월 ${+m[3]}일` : ''; };
  const ym7Ko = ym => ymKo(String(ym || '').replace('-', ''));
  /** F: 받아 둔 자료 파일 { ss site-stats, rs region/s07, more region/more, wide region/wide, wk weekly/index, temp temp/kr, cy chungyak/index, cyr chungyak/rates, loan loan_rates, onbid region/onbid, dev devmap, brief brief/index }
      돌려주는 글: '2006년 1월 ~ 2026년 12월 24일 신고분' 처럼 실제 자료가 있는 날짜까지. 모르면 '' (지어내지 않음) */
  function dateOf(key, F) {
    F = F || {};
    const [a, b] = String(key || '').split(':');
    try {
      if (a === 'tr') { const it = ((F.ss && F.ss.trades && F.ss.trades.items) || []).find(x => x.k === b); const to = it && dayKo(it.updated); return it && to ? `${ym7Ko(it.from)} ~ ${to} 신고분` : ''; }
      if (a === 'rs') {
        const s = F.rs && F.rs.src && F.rs.src[b];
        if (b === 'price') { const to = (F.rs && F.rs.dataTo) || (s && s.to); return to ? `${ymKo(to)} 계약까지` : ''; }
        if (!s) return '';
        if (s.ym) return `${ymKo(s.ym)} 기준`;
        if (s.at) return b === 'sup' ? `${dayKo(s.at)} 공고까지` : `${dayKo(s.at)} 기준`;
        return '';
      }
      if (a === 'more') {
        const s = F.more && F.more.src && F.more.src[b]; if (!s) return '';
        if (b === 'bp') { const sd = (F.more && F.more.sd) || {}, ms = Object.keys(sd).map(k => sd[k] && sd[k].bp && sd[k].bp[2]).filter(x => /^\d{6}$/.test(String(x))).sort(); return ms.length ? `${ymKo(ms[0]) === ymKo(ms[ms.length - 1]) ? '' : '시·도마다 다름 · 최근 '}${ymKo(ms[ms.length - 1])} 기준` : (s.ym ? `${ymKo(s.ym)} 기준` : ''); }
        if (s.ym) return `${ymKo(s.ym)} 기준`;
        if (s.y) return `${s.y}년 조사 기준`;
        if (s.at) return `${dayKo(s.at)} 공표`;
        return '';
      }
      if (a === 'wide') {
        const W = F.wide || {};
        if (b === 'cci') { const C = W.cci || {}, last = Object.keys(C).map(k => (C[k] || []).map(x => x && x[0]).filter(x => /^\d{6}$/.test(String(x))).sort().pop()).filter(Boolean).sort().pop(); return last ? `${ymKo(last)} 기준` : ''; }
        if (b === 'hai') {   /* 분기 자료: KOSIS 시점 'YYYYQQ'(202502 = 2025년 2분기) — 월로 읽지 않음 */
          const H = W.hai || {}, last = Object.keys(H).map(k => (H[k] || []).map(x => x && String(x[0])).filter(x => /^\d{5,6}$/.test(x)).sort().pop()).filter(Boolean).sort().pop();
          const se = ((W.src || {}).hai || {}).se; if (!last) return '';
          return se === 'Q' || /^\d{4}0?[1-4]$/.test(last) && se !== 'M' ? `${last.slice(0, 4)}년 ${+last.slice(4)}분기 기준` : `${ymKo(last)} 기준`;
        }
        if (b === 'live') { const L = W.live || {}, wd = L.weekday && L.weekday.date, we = L.weekend && L.weekend.date; return wd ? `${dayKo(wd)}(평일)${we ? ' · ' + dayKo(we) + '(주말)' : ''} 하루 기준` : ''; }
        if (b === 'kicox') { const f = ((W.src || {}).kicox || {}).file || '', m = /(\d{4})년\s*(\d)분기/.exec(f); return m ? `${m[1]}년 ${m[2]}분기 기준` : ''; }
        return '';
      }
      if (a === 'weekly') { const w = F.wk && (F.wk.weeks || [])[0]; return w && w.from && w.to ? `${dayKo(w.from)} ~ ${dayKo(w.to)} 계약${w.status === 'prov' ? '(잠정)' : ''}` : ''; }
      if (a === 'temp') { const lm = F.temp && F.temp.lm; return lm ? `${ymKo(lm)} 계약까지` : ''; }
      if (a === 'cys') { const s = F.cy && F.cy.scores; return s && s.fromD && s.toD ? `${dayKo(s.fromD)} ~ ${dayKo(s.toD)} 청약 결과` : ''; }
      if (a === 'cyr') { const R = F.cyr && F.cyr.rows, at = R ? Object.values(R).map(x => String((x && x.at) || '')).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort() : []; return at.length ? `${dayKo(at[0])} ~ ${dayKo(at[at.length - 1])} 접수 결과` : ''; }
      if (a === 'cyn') { const u = F.cy && F.cy.updated; return u ? `${dayKo(u)} 공고까지` : ''; }
      if (a === 'loan') { const L = F.loan || {}; return L.masof ? `${dayKo(L.masof)} 공시 기준` : L.asof ? `${dayKo(L.asof)} 기준` : ''; }
      if (a === 'onbid') { const O = F.onbid || {}; return O.from && O.to ? `${dayKo(O.from)} ~ ${dayKo(O.to)} 입찰 공고` : ''; }
      if (a === 'devmap') { const d = F.dev && F.dev.asof; return d ? `${dayKo(d)} 확인` : ''; }
      if (a === 'brief') { const d = F.brief && F.brief.date; return d ? `${dayKo(d)} 신고분까지` : ''; }
    } catch (e) { return ''; }
    return '';
  }
  /** 기준일 계산에 쓰는 공개 파일(작은 것만 — 합쳐 약 60KB 압축) */
  const DATE_FILES = { ss: 'site-stats.json', rs: 'region/s07.json', more: 'region/more.json', wide: 'region/wide.json', wk: 'weekly/index.json', temp: 'temp/kr.json', cy: 'chungyak/index.json', loan: 'loan_rates.json', onbid: 'region/onbid.json', dev: 'devmap.json', brief: 'brief/index.json', cyr: 'chungyak/rates.json' };

  /* ---------- 도구 결과 → 보여 줄 모양(숫자·글은 도구 값 그대로) ---------- */
  const str = x => typeof x === 'string' ? x : (typeof x === 'number' && isFinite(x) ? String(x) : '');
  function model(r) {
    if (!r || r.ok !== true || !r.value || typeof r.value !== 'object') return null;
    const v = r.value, m = { head: str(v.head), nums: [], rows: [], table: null, lines: [], asOf: '', notes: [], src: [], screen: '' };
    (Array.isArray(v.nums) ? v.nums : []).forEach(n => { if (n && str(n.k) && str(n.v)) m.nums.push({ k: str(n.k), v: str(n.v), s: str(n.s) }); });
    (Array.isArray(v.rows) ? v.rows : []).forEach(x => { if (typeof x === 'string' && x) m.rows.push([x]); else if (Array.isArray(x) && str(x[0])) m.rows.push(x.slice(0, 3).map(str)); });
    /* '이름 — 값 — 건수' 세 칸 줄만 있으면(전세가율·수익률 region_lease) 숫자 칸으로 — 글은 그대로 나눠 담기만 */
    if (!m.nums.length && m.rows.length && m.rows.every(x => x.length === 1 && x[0].split(' — ').length === 3)) { m.rows.forEach(x => { const p = x[0].split(' — '); m.nums.push({ k: p[0], v: p[1], s: p[2] }); }); m.rows = []; }
    /* 상권(comm_market): 한국부동산원 상권별 값 — 도구 value.rone 그대로 */
    if (Array.isArray(v.rone) && v.rone.length) {
      m.table = { cols: ['상권', '종류', '항목', '값', '조사'], rows: [] };
      v.rone.forEach(a => (a.items || []).forEach(i => m.table.rows.push([str(a.area), str(i.type), str(i.metric), str(i.value), str(i.at)])));
    }
    (Array.isArray(v.lines) ? v.lines : []).forEach(x => { if (str(x) && str(x) !== m.head) m.lines.push(str(x)); });
    (Array.isArray(r.basis) ? r.basis : []).forEach(x => { if (str(x) && m.lines.indexOf(str(x)) < 0 && str(x) !== m.head) m.lines.push(str(x)); });
    m.asOf = Array.isArray(r.asOf) ? r.asOf.map(str).filter(Boolean).join(' · ') : str(r.asOf);
    (Array.isArray(r.assume) ? r.assume : []).forEach(x => { if (str(x)) m.notes.push(str(x)); });
    if (Array.isArray(v.notes)) v.notes.forEach(x => { if (str(x) && m.notes.indexOf(str(x)) < 0) m.notes.push(str(x)); });
    (Array.isArray(r.src) ? r.src : []).forEach(s => { if (s && str(s.t)) m.src.push({ t: str(s.t), url: /^https:\/\//.test(str(s.url)) ? str(s.url) : '' }); });
    if (str(r.screen) && /^[a-z][a-z0-9/_\-?=&.%]*$/i.test(r.screen)) m.screen = r.screen;
    if (!m.head && !m.nums.length && !m.rows.length && !m.lines.length && !m.table) return null;
    return m;
  }
  /** 도구가 숫자를 못 낸 이유 — 쉬운 말(0건이라는 뜻이 아님을 분명히) */
  function whyText(r) {
    const v = r && r.value, t = v && (str(v.msg) || str(v.note) || str(v.head));
    if (r && r.why === 'need') return '지역을 먼저 골라 주세요.';
    if (t) return t;
    return '이 지역은 이 통계 자료가 아직 없거나 표본이 적어 숫자로 보여 드리지 못해요. 다른 지역을 골라 보세요.';
  }

  const API = { KINDS, TOPICS, ITEMS, VIEWS, DATE_FILES, usable, callOf, filter, counts, hrefOf, mapHrefOf, dateOf, model, whyText, kindName, topicName, ymKo, dayKo };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_STATS_CAT = API;
})(typeof window !== 'undefined' ? window : globalThis);
