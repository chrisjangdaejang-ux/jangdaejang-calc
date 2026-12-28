/* 등기부 서류 올리기 '형태별' 회귀 시험(대표 12/28 '서류 올리기를 다양한 경우로 시험했나') — 모두 가상의 주소·이름·회사·금액.
   tools/reg-variants/fixtures/*.json = 인터넷등기소 모양 PDF(글자층)·스캔 PDF·휴대폰 사진(기울어짐·어두움·반사·잘림·여러 장)·
   휴대폰 PDF 보기 캡처·다른 앱 재구성 캡처(워터마크·가린 이름)·계약서/건축물대장을 실제 브라우저의 기기 안 판독(pdf.js·tesseract)으로 읽은 글자.
   (다시 만들기: python3 tools/reg-variants/make.py /tmp/rv && python3 tools/reg-variants/run.py /tmp/rv)
   두 화면 길(A 전세 안전 점검 등기부 올리기 · B AI 비서 사진·PDF 첨부)로 다시 채점해 기대 결과(cases.json)와 비교해요.
   합격 기준은 tools/reg-variants/check.js 맨 위 설명(모집단 전수 · 정확한 실패 서명 · 늘 켜진 안전 관문 · 결과 미획득 실패).
   ⚠ exit 0 은 '알려진 실패 말고 새로 나빠진 게 없다'는 뜻이지 제품 합격이 아니에요(맨 아래 줄의 fatal·miss 수를 보세요). */
'use strict';
const { check } = require('./reg-variants/check.js');
const r = check();
r.lines.forEach(l => console.log(l));
if (r.bad) process.exitCode = 1;
