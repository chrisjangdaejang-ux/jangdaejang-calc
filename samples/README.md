# 집예보 유료 리포트 견본 (공유용 · 운영 미반영)

대표 12/20 18:16 역할 지시: 유료상품 기획·콘텐츠는 ChatGPT 주도, Claude는 데이터·계산·연결·PDF 자동 생성·결제/다운로드 담당.
이 폴더는 ChatGPT가 콘텐츠 설계에 바로 쓸 수 있도록 Claude가 지금까지 만든 실제 데이터 견본을 모은 것입니다(모두 공개 실거래 자료, 지번·개인정보 없음).

- danji-report/ : 아파트 단지 리포트(검증 자료) 9,900원 — 운영 판매 중. 코드 assets/danji-report-core.js · danji-report-pdf.js · print-brand.js
- danji-compare/ : 단지 비교 패키지(검증 자료) — 운영 반영(#448). 코드 assets/danji-compare-core.js · danji-compare-pdf.js. 대표 지적: 단건 나열 수준이라 29,000원은 비쌈 → 내용·가격 재설계 필요
- type-reports/ : 유형별 견본 9종(오피스텔·빌라·재개발·단독다가구·구분상가·통건물·토지·원룸투룸·분양권). 코드 assets/type-report-core.js · type-report-pdf.js · tools/type-report-samples.js. 판정·부족 자료는 type-reports/판정.md

알려진 결함: 전세 계산에 공공임대 의심 계약이 섞일 수 있음(calc #450/#451) — 유료 PDF 전세 숫자에도 영향. supply/·price_recent/ 공개 파일 미반영(평형 '확인 중').
