# v2 매트릭스 기계 채점 — v2(집예보 도구) vs 일반 AI 기준답(도구 없는 같은 모델)

턴 572 · ▲ v2 수치 근거 우위 351 · = 비슷 201 · ▼ 확인 필요 20 | 장애 대체 0 · 시간 초과 0 · v2 '자료 없음' 문구 47 · v2 묻기만 11

| 표시 | 대화#턴 | 질문 | v2 도구 | v2 수치 | 기준 수치 | v2 ms |
|---|---|---|---|---|---|---|
| = | CEO-PARCEL#1 | 전남 화순군 회진리 산 23번지 시세 얼마야? | parcel_info | 0 | 0 | 55362 |
| ▲ | CEO-CEO#1 | 결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약? | cy_notices·cy_nearby·chungyak | 10 | 3 | 64151 |
| ▲ | CEO-CEO#2 | 무주택 3년이고 부양가족은 아내 1명이야 | chungyak·cy_notices·cy_nearby | 10 | 4 | 22951 |
| ▲ | CEO-CEO#3 | 아 무주택 3년이 아니라 4년이야 | chungyak·cy_scores | 12 | 3 | 19411 |
| ▲ | CEO-CEO#4 | 배우자 통장은 없어요 | chungyak | 6 | 1 | 20775 |
| = | CEO-SW1#1 | 상가 건물 월세 150만원 임차할까? | consult_topic | 1 | 3 | 44622 |
| ▲ | CEO-SW1#2 | 이제 대전 청약 알려줘 | cy_notices·cy_nearby | 25 | 1 | 18922 |
| ▲ | CEO-SW1#3 | 서울 아파트 청약은? | cy_notices·cy_nearby | 22 | 1 | 16449 |
| = | CEO-SW1#4 | 이번에는 청약 가점 계산해줘 | chungyak | 2 | 5 | 7466 |
| ▲ | CEO-SW2#1 | 마포 래미안 시세 얼마야? | danji_find·recent_trades | 13 | 0 | 32191 |
| = | CEO-SW2#2 | 세금은? | danji_find·consult_topic·calc_card | 1 | 0 | 19053 |
| ▲ | CEO-SW2#3 | 양도세는? | rule_info·transfer_tax·transfer_tax | 2 | 2 | 14513 |
| = | CEO-TX1#1 | 6억 집 사면 2주택 되는데 취득세? | rule_info·acq_tax·rule_info | 1 | 9 | 26158 |
| = | CEO-TX1#2 | 마포구야 | reg_check·acq_tax·rule_info | 6 | 7 | 17762 |
| = | CEO-TX1#3 | 대출은 얼마나 나와? | loan_limit | 1 | 5 | 9512 |
| = | CEO-LN1#1 | 연봉 6천인데 6억 집 대출 얼마나 돼? | loan_limit | 1 | 13 | 16187 |
| ▲ | CEO-LN1#2 | 무주택이고 서울 강서구야 | loan_limit | 14 | 6 | 9168 |
| = | CEO-LN2#1 | 6억 집 대출 대충 얼마야? | loan_limit | 6 | 9 | 14869 |
| = | CEO-MS#1 | 결혼 안 했어요. 미혼이고 무주택 5년, 부양가족 없어요, 통장 7년이면 | chungyak | 7 | 13 | 13898 |
| ▲ | CEO-MS#2 | 청약통장 7년이 아니라 해지했어요 | chungyak | 6 | 1 | 7099 |
| ▲ | LAW-Q00#1 | 신혼부부 특별공급 소득 기준이 어떻게 돼? | cy_rules | 9 | 8 | 13383 |
| ▲ | LAW-Q01#1 | 맞벌이면 신혼부부 특공 소득 기준 달라? | cy_rules | 6 | 0 | 12580 |
| ▲ | LAW-Q02#1 | 신생아 특공 민영주택에도 있어? | rule_info·cy_rules | 3 | 0 | 10723 |
| ▲ | LAW-Q03#1 | 신생아 특별공급 조건 알려줘 | cy_rules | 12 | 3 | 8344 |
| ▲ | LAW-Q04#1 | 노부모 부양 특공 실제로 같이 살아야 해? | cy_rules | 4 | 0 | 9570 |
| = | LAW-Q05#1 | 노부모 특공은 세대주여야 해? | rule_info | 1 | 1 | 5930 |
| ▲ | LAW-Q06#1 | 생애최초 특공 소득세 5년 납부 조건이 뭐야? | rule_info | 5 | 4 | 6324 |
| ▲ | LAW-Q07#1 | 생애최초 특별공급 1인 가구도 돼? | rule_info | 3 | 1 | 5576 |
| = | LAW-Q08#1 | 다자녀 특공 자녀 몇 명부터야? | cy_rules | 1 | 0 | 4386 |
| = | LAW-Q09#1 | 다자녀 특별공급 배점표 알려줘 | cy_rules·rule_info | 2 | 34 | 8847 |
| = | LAW-Q10#1 | 청년 특별공급 민영도 있어? | rule_info·cy_rules | 1 | 1 | 7633 |
| = | LAW-Q11#1 | 청년 특공 나이 기준 | cy_rules | 0 | 0 | 4952 |
| ▲ | LAW-Q12#1 | 기관추천 특공 대상이 누구야? | cy_rules | 2 | 0 | 6182 |
| = | LAW-Q13#1 | 중소기업 다니는데 기관추천 특공 가능해? | rule_info·cy_rules | 0 | 0 | 8753 |
| = | LAW-Q14#1 | 이전기관 종사자 특별공급이 뭐야? | rule_info·rule_info | 0 | 0 | 9939 |
| ▲ | LAW-Q15#1 | 특별공급 종류 뭐 있어? | rule_info·cy_rules | 2 | 0 | 10435 |
| = | LAW-Q16#1 | 민영주택 1순위 조건 | rule_info·cy_rules | 3 | 17 | 12257 |
| = | LAW-Q17#1 | 투기과열지구 1순위는 세대주만 돼? | rule_info·cy_rules | 1 | 0 | 8431 |
| ▲ | LAW-Q18#1 | 가점제 추첨제 비율 알려줘 | rule_info·cy_rules | 24 | 18 | 13281 |
| ▲ | LAW-Q19#1 | 85㎡ 초과는 추첨제 비율이 얼마야? | rule_info·cy_rules | 8 | 2 | 13848 |
| ▲ | LAW-Q20#1 | 서울 청약 예치금 얼마야? | rule_info·cy_rules | 12 | 9 | 10060 |
| ▲ | LAW-Q21#1 | 지방 102㎡ 예치금 | rule_info·cy_rules | 4 | 4 | 12146 |
| = | LAW-Q22#1 | 무주택 기간은 언제부터 계산해? | rule_info | 0 | 0 | 15735 |
| = | LAW-Q23#1 | 부모님 집이 있으면 무주택 아니야? 무주택 예외 | rule_info | 0 | 0 | 11398 |
| ▲ | LAW-Q24#1 | 소형 저가주택 있으면 무주택으로 인정돼? | rule_info·cy_rules | 2 | 0 | 14695 |
| ▲ | LAW-Q25#1 | 부양가족 인정 기준 | cy_rules | 6 | 2 | 15030 |
| ▲ | LAW-Q26#1 | 30세 넘은 자녀도 부양가족 인정돼? | rule_info·cy_rules | 4 | 2 | 19155 |
| = | LAW-Q27#1 | 재당첨 제한 기간은? | rule_info·cy_rules | 1 | 2 | 17032 |
| ▲ | LAW-Q28#1 | 분양권 있으면 무주택 아니야? | rule_info·house_count | 4 | 1 | 17507 |
| ▲ | LAW-Q29#1 | 배우자가 집 있으면 신혼부부 특공 못 넣어? | rule_info | 3 | 0 | 12775 |
| ▲ | LAW-Q30#1 | 혼인 7년 넘으면 신혼 특공 안 돼? | rule_info | 4 | 2 | 9859 |
| ▲ | LAW-Q31#1 | 생애최초랑 신혼부부 특공 둘 다 넣을 수 있어? | rule_info | 3 | 0 | 13435 |
| ▲ | TAX-T0#1 | 대전 오피스텔 1억 8천에 사면 취득세? | acq_tax | 12 | 5 | 8257 |
| = | TAX-T1#1 | 대구 꼬마빌딩 25억 사면 취득세 얼마야? | acq_tax | 7 | 12 | 11873 |
| = | TAX-T2#1 | 서울 강남구 상가 12억 사면 취득세? | acq_tax | 6 | 12 | 9840 |
| = | TAX-T3#1 | 경기 양평 토지 2억 사면 취득세 얼마야? | acq_tax | 6 | 9 | 13250 |
| = | TAX-T4#1 | 부산 해운대구 오피스텔 3억 사면 취득세는? | acq_tax | 7 | 9 | 13199 |
| = | TAX-T5#1 | 서울 마포구 아파트 9억 사면 취득세 얼마야? 1주택 | acq_tax | 7 | 9 | 15008 |
| = | TAX-T6#1 | 인천 연수구 아파트 6억 2주택 되면 취득세? | acq_tax | 6 | 8 | 12620 |
| = | TAX-T7#1 | 부산 수영구 상가 5억에 사서 5년 뒤 6억에 팔면 양도세 얼마야? | rule_info·transfer_tax | 8 | 10 | 15294 |
| = | TAX-T8#1 | 서울 마포구 아파트 2017년 6억에 사서 지금 12억에 팔면 양도세?  | transfer_tax | 5 | 13 | 12078 |
| ▲ | TAX-T9#1 | 대구 수성구 빌라 2억 사면 취득세? | acq_tax | 7 | 0 | 10677 |
| ▲ | TAX-N0#1 | 광주 서구 상가 3억 5천 사면 취득세 얼마야? | acq_tax | 12 | 9 | 8434 |
| ▲ | TAX-N1#1 | 경남 창원 오피스텔 1억 2천 사면 취득세? | acq_tax | 11 | 0 | 11281 |
| = | TAX-N2#1 | 충북 청주 토지 8천만원 사면 취득세는? | acq_tax | 6 | 10 | 11602 |
| ▲ | TAX-N3#1 | 서울 성동구 근린생활시설 건물 30억 사면 취득세 얼마? | acq_tax | 14 | 13 | 13107 |
| = | TAX-N4#1 | 전북 전주 상가 2억 사면 취득세랑 농특세 다 합치면? | acq_tax | 6 | 15 | 15662 |
| = | TAX-N5#1 | 제주 토지 5억 사면 취득세? | acq_tax | 6 | 7 | 15244 |
| ▲ | TAX-R0#1 | 경기 성남 분당 아파트 2015년 5억에 사서 지금 11억에 팔면 양도세 | transfer_tax | 12 | 10 | 12157 |
| ▼ | TAX-R1#1 | 대구 수성구 아파트 2019년 4억 사서 7억에 팔면 양도세 얼마? 1주 | transfer_tax | 7 | 9 | 16985 |
| = | TAX-R2#1 | 서울 송파구 아파트 2018년 8억에 사서 15억에 팔면 양도세? 1주택 | transfer_tax | 13 | 23 | 16256 |
| = | TAX-R3#1 | 부산 해운대 아파트 2020년 3억 사서 5억 팔면 양도세? 1주택인데  | transfer_tax | 4 | 9 | 20939 |
| ▲ | CY-N00#1 | 서울 노원구 신혼부부인데 청약 넣을 만한 곳 있어? | cy_notices·cy_nearby | 11 | 1 | 30079 |
| ▲ | CY-N01#1 | 부산 해운대 분양 예정 있어? 가점 50점이면 될까 | cy_notices·cy_nearby | 10 | 5 | 26757 |
| ▲ | CY-N02#1 | 대구 수성구 청약 예정 단지랑 커트라인 알려줘 | cy_notices·cy_nearby | 28 | 1 | 39188 |
| ▲ | CY-N03#1 | 인천 송도 생애최초로 청약하려는데 어디 있어? | cy_notices·cy_nearby | 14 | 0 | 51180 |
| ▲ | CY-N04#1 | 광주 북구 청약 일정 있어? | cy_notices·cy_nearby | 26 | 1 | 27712 |
| ▲ | CY-N05#1 | 대전 유성구 청약 예정인 곳 | cy_notices·cy_nearby | 14 | 1 | 35918 |
| ▲ | CY-N06#1 | 울산 남구 아파트 분양 예정 있어? | cy_notices·cy_nearby | 11 | 1 | 31261 |
| ▲ | CY-N07#1 | 세종시 청약 넣을 만한 곳 있어? 무주택 5년 부양가족 2명 통장 8년 | cy_notices·cy_nearby | 9 | 5 | 26214 |
| ▲ | CY-N08#1 | 화성 동탄 청약 커트라인 얼마야? | cy_scores·cy_notices | 7 | 1 | 40187 |
| ▲ | CY-N09#1 | 강원 원주 청약 예정 단지 있어? | cy_notices·cy_nearby | 5 | 1 | 23143 |
| ▲ | CY-N10#1 | 청주 청약 예정 있어? | cy_notices·cy_nearby | 12 | 1 | 30144 |
| ▲ | CY-N11#1 | 천안 청약 넣을 만한 곳 | cy_notices·cy_nearby | 9 | 1 | 19463 |
| ▲ | CY-N12#1 | 전주 분양 예정 아파트 있어? | cy_notices·cy_nearby | 11 | 1 | 18288 |
| ▲ | CY-N13#1 | 순천 청약 일정 | cy_notices·cy_nearby | 22 | 1 | 18480 |
| ▲ | CY-N14#1 | 포항 청약 예정 단지 알려줘 | cy_notices | 3 | 1 | 12414 |
| ▲ | CY-N15#1 | 창원 청약 커트라인 얼마 정도야? | cy_scores·cy_notices·cy_nearby | 37 | 0 | 11769 |
| ▲ | CY-N16#1 | 제주시 청약 예정 있어? | cy_notices·cy_nearby | 6 | 1 | 11601 |
| ▲ | MX-G0-0#1 | 서울 마포구 오피스텔 투자 수익률 어때? | comm_market·comm_market | 11 | 5 | 11236 |
| = | MX-G0-1#1 | 부산 해운대구 오피스텔 투자 수익률 어때? | region_lease | 7 | 8 | 11196 |
| ▲ | MX-G0-2#1 | 대구 수성구 오피스텔 투자 수익률 어때? | region_lease | 9 | 6 | 10767 |
| ▲ | MX-G0-3#1 | 인천 연수구 오피스텔 투자 수익률 어때? | comm_market·region_lease | 8 | 4 | 13276 |
| ▲ | MX-G1-0#1 | 대전 유성구 빌라 전세 들어가도 안전할까? | consult_topic·region_lease·lease_calc | 6 | 0 | 16112 |
| ▲ | MX-G1-1#1 | 경기 수원시 영통구 빌라 전세 들어가도 안전할까? | region_lease·consult_topic·rule_info | 11 | 0 | 14499 |
| ▲ | MX-G1-2#1 | 광주 서구 빌라 전세 들어가도 안전할까? | region_lease·region_stats·public_stats | 3 | 0 | 10301 |
| ▲ | MX-G1-3#1 | 울산 남구 빌라 전세 들어가도 안전할까? | region_lease·rule_info | 9 | 0 | 12286 |
| ▲ | MX-G2-0#1 | 충북 청주시 흥덕구 아파트 전세가율 높은 단지 어디야? | region_lease | 36 | 0 | 11815 |
| ▲ | MX-G2-1#1 | 전북 전주시 완산구 아파트 전세가율 높은 단지 어디야? | region_lease | 35 | 0 | 12212 |
| ▲ | MX-G2-2#1 | 경남 창원시 성산구 아파트 전세가율 높은 단지 어디야? | region_lease | 29 | 0 | 9441 |
| ▲ | MX-G2-3#1 | 강원 원주시 아파트 전세가율 높은 단지 어디야? | region_lease | 23 | 0 | 11590 |
| ▲ | MX-G3-0#1 | 서울 마포구 빌라 전세가율 높은 동네 알려줘 | region_lease | 27 | 0 | 13029 |
| ▲ | MX-G3-1#1 | 부산 해운대구 빌라 전세가율 높은 동네 알려줘 | region_lease | 27 | 3 | 11681 |
| ▲ | MX-G3-2#1 | 대구 수성구 빌라 전세가율 높은 동네 알려줘 | region_lease | 25 | 3 | 9709 |
| ▲ | MX-G3-3#1 | 인천 연수구 빌라 전세가율 높은 동네 알려줘 | region_lease | 13 | 0 | 10166 |
| ▲ | MX-G4-0#1 | 대전 유성구 오피스텔 전세가율 어느 정도야? | region_lease | 8 | 6 | 11468 |
| ▲ | MX-G4-1#1 | 경기 수원시 영통구 오피스텔 전세가율 어느 정도야? | region_lease | 6 | 1 | 12138 |
| ▲ | MX-G4-2#1 | 광주 서구 오피스텔 전세가율 어느 정도야? | region_lease | 6 | 0 | 11115 |
| ▲ | MX-G4-3#1 | 울산 남구 오피스텔 전세가율 어느 정도야? | region_lease | 8 | 1 | 5889 |
| ▲ | MX-G5-0#1 | 충북 청주시 흥덕구 다가구 사서 월세 받으면 수익률 어때? | public_stats·comm_market·nonres_rank | 15 | 7 | 13386 |
| = | MX-G5-1#1 | 전북 전주시 완산구 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·comm_market | 4 | 10 | 17723 |
| = | MX-G5-2#1 | 경남 창원시 성산구 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·comm_market | 5 | 7 | 19647 |
| = | MX-G5-3#1 | 강원 원주시 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·comm_market | 1 | 7 | 26312 |
| ▲ | MX-X0#1 | 서울 성북구 재개발 입주권 사면 취득세 얼마야? 권리가액 4억에 프리미엄 | rule_info·acq_tax·acq_tax | 9 | 6 | 22235 |
| ▲ | MX-X1#1 | 부산 분양권 7억에 사면 세금 어떻게 돼? | rule_info·calc_card·acq_tax | 8 | 6 | 23789 |
| ▲ | MX-X2#1 | 대전 오피스텔 1억 8천에 사면 취득세? | acq_tax | 9 | 9 | 13040 |
| ▲ | MX-X3#1 | 대구 꼬마빌딩 25억 사면 취득세 얼마야? | acq_tax | 12 | 12 | 10339 |
| = | MX-X4#1 | 경기 양평 계획관리지역 땅 500평에 몇 평까지 지을 수 있어? | consult_topic·rule_info | 2 | 4 | 28616 |
| = | MX-X5#1 | 충남 천안 자연녹지 땅 200평이면 건물 얼마나 지어? | rule_info | 2 | 7 | 24553 |
| ▲ | MX-X6#1 | 세종 나성동 빌라 최근 거래 알려줘 | area_trades | 9 | 0 | 25382 |
| = | MX-X7#1 | 제주 노형동 아파트 최근 실거래 알려줘 | area_trades | 0 | 0 | 20625 |
| ▲ | MX-X8#1 | 부산 서면 상가 임대료 얼마야? | comm_market | 4 | 3 | 17634 |
| ▲ | MX-X9#1 | 대전 둔산동 상가 공실률 어때? | comm_market | 7 | 0 | 19782 |
| ▲ | MX-L2#1 | 부산 해운대구 오피스텔 월세 얼마야? | market_lookup | 14 | 5 | 22077 |
| ▲ | MX-L2#2 | 수익률은? | nonres_rank·region_lease | 10 | 8 | 15047 |
| ▲ | MX-L2#3 | 1억에 사면 취득세는? | acq_tax | 7 | 6 | 7672 |
| ▲ | MX-L2#4 | 월세 60이면 수익률 다시 계산해줘 | calc_card | 9 | 8 | 7857 |
| = | MX-L2#5 | 공실 3개월 가정하면? | calc_card | 3 | 6 | 5625 |
| ▲ | MX-L2#6 | 해운대 말고 수영구는? | consult_topic·public_stats·comm_market | 6 | 5 | 13350 |
| ▲ | MX-L2#7 | 수영구 오피스텔 전세가율은? | region_lease | 6 | 3 | 7992 |
| ▲ | MX-L2#8 | 빌라는 어때? | region_lease | 8 | 3 | 7385 |
| ▲ | MX-L2#9 | 빌라 전세 안전해? | region_lease·lease_calc | 6 | 0 | 10483 |
| ▲ | MX-L2#10 | 상가는 임대료 얼마야? | public_stats·comm_market·comm_market | 6 | 0 | 9073 |
| ▲ | MX-L2#11 | 상가 공실률도 | comm_market | 5 | 0 | 5670 |
| = | MX-L2#12 | 그럼 상가 5억에 월세 250이면? | consult_topic | 4 | 10 | 4563 |
| ▲ | MX-L2#13 | 대출 3억 받으면 수익률은? 금리 4.5% | consult_topic·calc_card·calc_card | 11 | 3 | 8694 |
| ▲ | MX-L2#14 | 세금까지 생각하면? | consult_topic·rule_info·calc_card | 3 | 0 | 10786 |
| = | MX-L2#15 | 팔 때 양도세는? 5년 보유 후 6억에 판다면 | consult_topic·rule_info·transfer_tax | 12 | 15 | 12240 |
| = | MX-L2#16 | 상가 말고 꼬마빌딩은 얼마야? | consult_topic·rule_info | 0 | 1 | 8312 |
| ▲ | MX-L2#17 | 해운대 꼬마빌딩 최근 거래 | nonres_rank | 20 | 0 | 8312 |
| ▲ | MX-L2#18 | 취득세는 얼마야 20억이면 | acq_tax | 6 | 1 | 6363 |
| ▲ | MX-L2#19 | 정리해서 어디가 제일 나아? | nonres_rank·nonres_rank·consult_topic | 23 | 2 | 13696 |
| = | MX-L2#20 | 고마워요 |  | 0 | 0 | 2393 |
| ▲ | MX-L1#1 | 서울 마포구 아파트 전세 시세 알려줘 | market_lookup | 14 | 6 | 22897 |
| ▲ | MX-L1#2 | 84㎡ 기준으로는? | market_lookup | 6 | 1 | 9338 |
| ▲ | MX-L1#3 | 매매는 얼마야? | market_lookup | 6 | 3 | 10447 |
| ▲ | MX-L1#4 | 전세가율은 몇 %야? | market_lookup | 4 | 1 | 7941 |
| ▼ | MX-L1#5 | 그럼 갭투자 하면 얼마 필요해? | market_lookup·calc_card·consult_topic | 0 | 5 | 15575 |
| ▲ | MX-L1#6 | 취득세는? | calc_card | 8 | 3 | 5583 |
| ▲ | MX-L1#7 | 2주택이 되면 취득세 달라져? | rule_info·acq_tax | 14 | 6 | 8714 |
| ▲ | MX-L1#8 | 대출은 얼마나 나와? 연봉 8천 | calc_card | 15 | 9 | 5358 |
| ▲ | MX-L1#9 | 아 연봉 1억이야 | loan_limit·loan_limit | 11 | 7 | 8896 |
| ▲ | MX-L1#10 | 마포 말고 서대문구는? | loan_limit·reg_check | 14 | 4 | 6727 |
| ▲ | MX-L1#11 | 서대문구 84㎡ 매매 시세 | market_lookup | 7 | 1 | 11492 |
| ▲ | MX-L1#12 | 두 곳 비교해줘 | danji_find·market_lookup·market_lookup | 17 | 2 | 17794 |
| ▲ | MX-L1#13 | 학군은 어디가 나아? | market_lookup·calc_card·region_stats | 2 | 0 | 8674 |
| ▲ | MX-L1#14 | 요즘 거래량은? | trade_volume·trade_volume | 12 | 0 | 7857 |
| ▲ | MX-L1#15 | 앞으로 오를까? | price_trend·market_temp·public_stats | 9 | 1 | 18492 |
| = | MX-L1#16 | 청약으로 가는 건 어때? 무주택 7년 부양가족 2명 | rule_info·chungyak·cy_rules | 1 | 5 | 10437 |
| ▲ | MX-L1#17 | 서울 청약 예정 단지 있어? | cy_notices·cy_nearby | 18 | 2 | 14242 |
| = | MX-L1#18 | 커트라인은 몇 점이야? | cy_nearby | 7 | 8 | 5802 |
| ▲ | MX-L1#19 | 내 가점으로 될까? | cy_rules·calc_card | 3 | 3 | 11841 |
| = | MX-L1#20 | 결국 뭐가 나을까 정리해줘 | chungyak | 1 | 2 | 7697 |
| = | MX-L1#21 | 고마워 |  | 0 | 0 | 4901 |
| ▲ | BUY-SANGGYE#1 | 상계동에서 5억원으로 투자하면 좋을 아파트는? | budget_search·danji_find·danji_find | 36 | 7 | 39365 |
| ▲ | BUY-SANGGYE#2 | 현금 5억이야. 대출은 안 쓸래 | budget_search | 44 | 5 | 10718 |
| ▲ | BUY-GWANGMYEONG-GAP#1 | 광명 철산동 6억 갭투자 할만한 곳 | budget_search·budget_search·danji_find | 11 | 8 | 41748 |
| ▲ | BUY-DAEGU-BEOMEO#1 | 대구 수성구 범어동 7억으로 살만한 아파트 | budget_search | 53 | 2 | 40710 |
| ▲ | BUY-DAEJEON-YUSEONG#1 | 대전 유성구 3억으로 투자할 아파트 추천 | budget_search·budget_search | 47 | 7 | 24927 |
| ▲ | BUY-BUSAN-JWADONG#1 | 부산 해운대 좌동 4억 투자용 아파트 추천해줘 | budget_search·danji_find·danji_find·danji_find·danji_find·danji_find | 45 | 5 | 53188 |
| ▲ | BUY-BUSAN-JWADONG#2 | 전세 끼고 사면 실제로 얼마 필요해? | budget_search·budget_search·closing_costs | 10 | 10 | 16766 |
| = | BUY-INCHEON-SONGDO#1 | 송도동 8억으로 신혼집 겸 투자할 아파트 | budget_search·rule_info | 1 | 5 | 25111 |
| ▼ | BUY-SUWON-YEONGTONG#1 | 수원 영통 6억 이하 실거주 겸 투자 아파트 알려줘 | budget_search·future_plans·public_stats | 36 | 7 | 37426 |
| ▲ | BUY-ULSAN-OKDONG#1 | 울산 옥동 4억 아파트 뭐가 좋아? | budget_search | 34 | 2 | 43559 |
| ▲ | BUY-GWANGJU-BONGSEON#1 | 광주 남구 봉선동 학군 좋은 5억대 아파트 | budget_search·budget_search·life_info·danji_find·danji_find·danji_find·danji_find | 21 | 8 | 88693 |
| ▲ | BUY-JEJU-NOHYEONG#1 | 제주 노형동 5억 아파트 추천 | budget_search | 8 | 5 | 32107 |
| ▲ | BUY-CHEONGJU#1 | 청주 복대동 2억대 소형 아파트 투자 | budget_search·danji_find·danji_find | 54 | 5 | 66595 |
| ▲ | BUY-SEOUL-MAPO-JEONSE#1 | 마포구 아현동 전세 6억 이하 아파트 찾아줘 | budget_search | 11 | 4 | 57686 |
| = | BUY-SEOUL-MAPO-JEONSE#2 | 역에서 가까운 순으로 | danji_find·danji_find·near_station·near_station | 1 | 1 | 36240 |
| = | BUY-SINSA-AMB#1 | 신사동 15억 아파트 추천 | budget_search·rule_info | 2 | 5 | 43406 |
| ▲ | BUY-SINSA-AMB#2 | 강남 신사동이요 | budget_search | 15 | 3 | 24006 |
| ▲ | BUY-VILLA-WOLSE#1 | 상계동 빌라 월세 100만원 이하 | budget_search | 33 | 1 | 65006 |
| ▲ | CEO-DJCY#1 | 대전 청약 예정인 곳 있어? | cy_notices·cy_nearby | 15 | 1 | 58876 |
| ▲ | CEO-DJCY#2 | 커트라인 가늠할 수 있게 주변 청약 결과도 보여줘 | cy_nearby | 29 | 1 | 14421 |
| ▲ | CEO-PARCEL2#1 | 전남 장흥군 회진면 회진리 23번지 시세 얼마야? | parcel_info | 5 | 0 | 64064 |
| ▲ | M3-00-bld#1 | 서울 노원구 상계동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 29 | 0 | 43174 |
| ▲ | M3-00-bld#2 | 대지 평당가로 알려줘 | consult_topic·nonres_rank | 11 | 1 | 25255 |
| ▲ | M3-00-presale#1 | 서울 노원구 상계동 분양권 거래 있어? 웃돈 얼마야? | presale_deal·area_trades·rule_info | 19 | 2 | 41079 |
| = | M3-00-presale#2 | 분양권 팔면 양도세는? | rule_info·calc_card·rule_info | 0 | 1 | 17589 |
| ▲ | M3-00-shop#1 | 서울 노원구 상계동 상가 공실률이랑 임대료 어때? | comm_market·region_stats | 9 | 1 | 40351 |
| = | M3-00-shop#2 | 상가 5억 사면 취득세? | acq_tax | 6 | 10 | 9493 |
| ▲ | M3-00-factory#1 | 서울 공장 매매 시세 알려줘 | nonres_rank | 16 | 0 | 33528 |
| ▲ | M3-00-land#1 | 서울 노원구 상계동 토지 시세 평당 얼마야? | nonres_rank | 3 | 0 | 24601 |
| ▲ | M3-00-land#2 | 토지 5억 사면 취득세? | acq_tax | 11 | 9 | 12457 |
| ▲ | M3-00-offi#1 | 서울 노원구 상계동 오피스텔 월세 수익률 어때? | nonres_rank·region_lease | 7 | 3 | 37271 |
| = | M3-00-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 5 | 6 | 11905 |
| ▲ | M3-01-bld#1 | 서울 송파구 잠실동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 11 | 1 | 19095 |
| ▲ | M3-01-bld#2 | 대지 평당가로 알려줘 | nonres_rank·nonres_rank·nonres_rank | 8 | 0 | 13466 |
| ▲ | M3-01-land#1 | 서울 송파구 잠실동 토지 시세 평당 얼마야? | nonres_rank | 7 | 0 | 19816 |
| ▲ | M3-01-land#2 | 토지 20억 사면 취득세? | acq_tax | 7 | 4 | 9401 |
| ▲ | M3-01-multi#1 | 서울 송파구 잠실동 다가구 사서 월세 받으면 수익률 어때? | public_stats·comm_market·nonres_rank | 9 | 3 | 30641 |
| = | M3-01-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·calc_card | 2 | 10 | 14673 |
| ▲ | M3-01-ip#1 | 서울 송파구 잠실동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·redev_zone·redev_value | 17 | 0 | 29275 |
| ▲ | M3-01-factory#1 | 서울 공장 매매 시세 알려줘 | nonres_rank·comm_market | 31 | 0 | 16254 |
| = | M3-01-warehouse#1 | 서울 창고 임대료 어때? | comm_market·public_stats | 0 | 0 | 11694 |
| = | M3-02-multi#1 | 서울 마포구 아현동 다가구 사서 월세 받으면 수익률 어때? | nonres_rank·comm_market·area_trades | 5 | 7 | 16212 |
| = | M3-02-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·comm_market·lease_calc | 3 | 13 | 11165 |
| ▲ | M3-02-apt#1 | 서울 마포구 아현동에서 15억으로 살 만한 아파트 추천 | budget_search | 25 | 11 | 12552 |
| ▼ | M3-02-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·danji_find·danji_find·recent_trades | 9 | 19 | 12202 |
| = | M3-02-apt#3 | 취득세까지 포함하면? | danji_find·recent_trades·acq_tax | 12 | 19 | 12380 |
| ▲ | M3-02-land#1 | 서울 마포구 아현동 토지 시세 평당 얼마야? | nonres_rank | 4 | 0 | 12003 |
| = | M3-02-land#2 | 토지 15억 사면 취득세? | calc_card | 7 | 10 | 10049 |
| ▲ | M3-02-offi#1 | 서울 마포구 아현동 오피스텔 월세 수익률 어때? | comm_market·nonres_rank·region_lease | 11 | 4 | 24222 |
| = | M3-02-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 4 | 8 | 6812 |
| ▲ | M3-02-factory#1 | 서울 공장 매매 시세 알려줘 | nonres_rank | 22 | 0 | 25099 |
| ▲ | M3-02-ip#1 | 서울 마포구 아현동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·redev_value·rule_info | 4 | 0 | 52973 |
| = | M3-03-house#1 | 화곡동 단독주택 사면 취득세 얼마야? 4억 | acq_tax | 6 | 7 | 20037 |
| ▲ | M3-03-factory#1 | 서울 공장 매매 시세 알려줘 | nonres_rank | 16 | 0 | 25932 |
| = | M3-03-multi#1 | 서울 강서구 화곡동 다가구 사서 월세 받으면 수익률 어때? | public_stats·comm_market·consult_topic | 6 | 10 | 14171 |
| = | M3-03-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic | 2 | 13 | 4467 |
| ▲ | M3-03-shop#1 | 서울 강서구 화곡동 상가 공실률이랑 임대료 어때? | comm_market | 12 | 1 | 7715 |
| = | M3-03-shop#2 | 상가 4억 사면 취득세? | acq_tax | 6 | 10 | 4229 |
| = | M3-03-warehouse#1 | 서울 창고 임대료 어때? | comm_market·comm_market | 0 | 0 | 7741 |
| ▲ | M3-04-offi#1 | 불광동 오피스텔 전세 시세 | market_lookup | 14 | 5 | 7766 |
| ▲ | M3-03-apt#1 | 서울 강서구 화곡동에서 4억으로 살 만한 아파트 추천 | budget_search·danji_find·danji_find | 10 | 7 | 10741 |
| = | M3-03-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·building_price·villa_gap | 0 | 14 | 13134 |
| = | M3-03-apt#3 | 취득세까지 포함하면? | consult_topic·rule_info | 0 | 11 | 7396 |
| ▲ | M3-04-multi#1 | 서울 은평구 불광동 다가구 사서 월세 받으면 수익률 어때? | public_stats·nonres_rank·comm_market | 13 | 9 | 11407 |
| = | M3-04-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic | 2 | 8 | 8493 |
| ▲ | M3-04-apt#1 | 서울 은평구 불광동에서 7억으로 살 만한 아파트 추천 | budget_search·danji_find·danji_find | 13 | 8 | 12255 |
| ▲ | M3-04-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·recent_trades·recent_trades | 26 | 13 | 16112 |
| ▲ | M3-04-apt#3 | 취득세까지 포함하면? | danji_find·danji_find·acq_tax·acq_tax·closing_costs·closing_costs | 24 | 16 | 10526 |
| ▲ | M3-04-land#1 | 서울 은평구 불광동 토지 시세 평당 얼마야? | nonres_rank | 7 | 2 | 10481 |
| = | M3-04-land#2 | 토지 7억 사면 취득세? | acq_tax | 6 | 7 | 4597 |
| = | M3-04-warehouse#1 | 서울 창고 임대료 어때? | comm_market·public_stats | 0 | 0 | 11603 |
| ▲ | M3-04-shop#1 | 불광동 상가 매매 최근 거래 있어? | area_trades | 9 | 0 | 14040 |
| ▲ | M3-05-apt#1 | 경기 성남시 분당구 정자동에서 12억으로 살 만한 아파트 추천 | budget_search | 21 | 5 | 14894 |
| = | M3-05-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·danji_find | 1 | 7 | 33495 |
| = | M3-05-apt#3 | 취득세까지 포함하면? | calc_card·calc_card | 6 | 7 | 10225 |
| ▲ | M3-05-presale#1 | 경기 성남시 분당구 정자동 분양권 거래 있어? 웃돈 얼마야? | presale_deal·area_trades | 6 | 3 | 17537 |
| = | M3-05-presale#2 | 분양권 팔면 양도세는? | rule_info·transfer_tax·rule_info | 0 | 11 | 12054 |
| = | M3-05-land#1 | 경기 성남시 분당구 정자동 토지 시세 평당 얼마야? | nonres_rank | 2 | 3 | 12506 |
| ▲ | M3-05-land#2 | 토지 12억 사면 취득세? | calc_card | 12 | 4 | 8127 |
| ▲ | M3-05-offi#1 | 경기 성남시 분당구 정자동 오피스텔 월세 수익률 어때? | comm_market·nonres_rank·region_lease | 8 | 4 | 29311 |
| ▲ | M3-05-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 4 | 4 | 7502 |
| ▲ | M3-05-bld#1 | 경기 성남시 분당구 정자동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 2 | 0 | 12178 |
| ▲ | M3-05-bld#2 | 대지 평당가로 알려줘 | nonres_rank·nonres_rank | 9 | 0 | 8443 |
| ▲ | M3-05-shop#1 | 정자동 상가 매매 최근 거래 있어? | area_trades·area_trades | 11 | 1 | 12334 |
| = | M3-06-warehouse#1 | 경기 창고 임대료 어때? | comm_market·public_stats | 1 | 3 | 16425 |
| ▲ | M3-06-apt#1 | 경기 수원시 영통구 영통동 아파트 시세 어때? | market_lookup | 16 | 2 | 21772 |
| ▲ | M3-06-apt#2 | 최근 3개월 거래는? | area_trades | 13 | 1 | 8267 |
| ▲ | M3-06-apt#3 | 전세가율은? | market_lookup | 5 | 0 | 6325 |
| ▲ | M3-06-villa#1 | 경기 수원시 영통구 영통동 빌라 매매 시세 | nonres_rank | 12 | 0 | 11254 |
| ▲ | M3-06-bld#1 | 경기 수원시 영통구 영통동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 15 | 0 | 13511 |
| ▲ | M3-06-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 11 | 0 | 5592 |
| ▲ | M3-06-land#1 | 경기 수원시 영통구 영통동 토지 시세 평당 얼마야? | nonres_rank | 4 | 0 | 9348 |
| ▲ | M3-06-land#2 | 토지 6억 사면 취득세? | calc_card | 7 | 7 | 5302 |
| = | M3-06-house#1 | 영통동 단독주택 사면 취득세 얼마야? 6억 | acq_tax | 4 | 9 | 11473 |
| = | M3-07-ip#1 | 경기 고양시 일산서구 주엽동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·redev_pick·redev_value | 1 | 0 | 21787 |
| = | M3-07-villa#1 | 경기 고양시 일산서구 주엽동 빌라 매매 시세 | nonres_rank | 2 | 7 | 13881 |
| ▲ | M3-07-factory#1 | 경기 공장 매매 시세 알려줘 | nonres_rank | 20 | 0 | 17337 |
| ▲ | M3-07-apt#1 | 경기 고양시 일산서구 주엽동에서 5억으로 살 만한 아파트 추천 | budget_search | 33 | 8 | 10725 |
| ▲ | M3-07-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·recent_trades·recent_trades·recent_trades·closing_costs·closing_costs | 14 | 12 | 21477 |
| = | M3-07-apt#3 | 취득세까지 포함하면? | danji_find·recent_trades·acq_tax | 11 | 23 | 10580 |
| ▲ | M3-07-land#1 | 경기 고양시 일산서구 주엽동 토지 시세 평당 얼마야? | nonres_rank·nonres_rank | 6 | 1 | 17002 |
| ▲ | M3-07-land#2 | 토지 5억 사면 취득세? | calc_card | 8 | 7 | 5275 |
| ▲ | M3-07-offi#1 | 주엽동 오피스텔 전세 시세 | market_lookup | 12 | 2 | 11534 |
| ▲ | M3-08-shop#1 | 동탄 상가 매매 최근 거래 있어? | area_trades·area_trades | 2 | 1 | 15844 |
| ▲ | M3-08-apt#1 | 경기 화성시 동탄 아파트 시세 어때? | market_lookup | 17 | 0 | 13016 |
| ▲ | M3-08-apt#2 | 최근 3개월 거래는? | area_trades | 6 | 0 | 9889 |
| ▲ | M3-08-apt#3 | 전세가율은? | market_lookup·market_lookup | 12 | 0 | 18250 |
| = | M3-08-presale#1 | 경기 화성시 동탄 분양권 거래 있어? 웃돈 얼마야? | presale_deal | 0 | 1 | 16353 |
| = | M3-08-presale#2 | 분양권 팔면 양도세는? | rule_info·transfer_tax·rule_info | 0 | 9 | 16381 |
| ▲ | M3-08-villa#1 | 경기 화성시 동탄 빌라 매매 시세 | nonres_rank·market_lookup | 2 | 0 | 21215 |
| ▲ | M3-08-factory#1 | 경기 공장 매매 시세 알려줘 | nonres_rank | 18 | 1 | 29305 |
| ▼ | M3-08-multi#1 | 경기 화성시 동탄 다가구 사서 월세 받으면 수익률 어때? | public_stats·calc_card·consult_topic | 1 | 6 | 29168 |
| = | M3-08-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic | 2 | 10 | 5557 |
| = | M3-09-villa#1 | 민락동 빌라 전세 2억 안전해? | market_lookup·region_lease·lease_calc | 1 | 1 | 19824 |
| ▼ | M3-09-villa#2 | 전세가율이 몇 %야? | region_lease | 0 | 5 | 5863 |
| ▲ | M3-09-land#1 | 경기 의정부시 민락동 토지 시세 평당 얼마야? | nonres_rank | 4 | 0 | 17917 |
| ▲ | M3-09-land#2 | 토지 4억 사면 취득세? | acq_tax | 6 | 6 | 7694 |
| = | M3-09-shop#1 | 민락동 상가 매매 최근 거래 있어? | area_trades | 0 | 0 | 22157 |
| ▲ | M3-09-apt#1 | 경기 의정부시 민락동에서 4억으로 살 만한 아파트 추천 | budget_search·budget_search | 30 | 2 | 33378 |
| ▼ | M3-09-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·danji_find | 0 | 14 | 25257 |
| = | M3-09-apt#3 | 취득세까지 포함하면? | rule_info·consult_topic·acq_tax | 5 | 20 | 17939 |
| ▲ | M3-09-offi#1 | 경기 의정부시 민락동 오피스텔 월세 수익률 어때? | public_stats·region_lease | 11 | 10 | 23663 |
| ▲ | M3-09-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 5 | 1 | 6757 |
| = | M3-09-ip#1 | 경기 의정부시 민락동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·rule_info | 1 | 0 | 22403 |
| ▲ | M3-10-villa#1 | 송도동 빌라 전세 2억 안전해? | region_lease·rule_info | 6 | 2 | 24114 |
| = | M3-10-villa#2 | 전세가율이 몇 %야? | region_lease·market_lookup | 0 | 5 | 6940 |
| ▲ | M3-10-apt#1 | 인천 연수구 송도동에서 8억으로 살 만한 아파트 추천 | budget_search | 49 | 7 | 19243 |
| ▼ | M3-10-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | consult_topic·budget_search·danji_find | 0 | 13 | 23452 |
| = | M3-10-apt#3 | 취득세까지 포함하면? | danji_find·danji_find·danji_find | 0 | 6 | 10826 |
| ▲ | M3-10-bld#1 | 인천 연수구 송도동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 12 | 0 | 12046 |
| ▲ | M3-10-bld#2 | 대지 평당가로 알려줘 | consult_topic·calc_card | 9 | 0 | 12415 |
| ▲ | M3-10-multi#1 | 인천 연수구 송도동 다가구 사서 월세 받으면 수익률 어때? | public_stats·nonres_rank·comm_market | 7 | 5 | 18554 |
| = | M3-10-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·calc_card·deal_calc | 3 | 9 | 13819 |
| ▲ | M3-10-house#1 | 인천 연수구 송도동 단독주택 시세 알려줘 | nonres_rank | 2 | 0 | 13023 |
| = | M3-10-presale#1 | 인천 연수구 송도동 분양권 거래 있어? 웃돈 얼마야? | presale_deal | 0 | 1 | 8255 |
| ▼ | M3-10-presale#2 | 분양권 팔면 양도세는? | rule_info·transfer_tax·rule_info | 0 | 7 | 12530 |
| ▲ | M3-11-shop#1 | 인천 부평구 부평동 상가 공실률이랑 임대료 어때? | comm_market·comm_market | 9 | 1 | 11076 |
| ▲ | M3-11-shop#2 | 상가 3억 사면 취득세? | acq_tax | 11 | 7 | 4448 |
| = | M3-11-house#1 | 부평동 단독주택 사면 취득세 얼마야? 3억 | acq_tax | 5 | 10 | 6192 |
| ▲ | M3-11-bld#1 | 인천 부평구 부평동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 25 | 0 | 13252 |
| ▲ | M3-11-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 24 | 0 | 4951 |
| = | M3-11-ip#1 | 인천 부평구 부평동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·rule_info | 0 | 0 | 11377 |
| ▲ | M3-11-factory#1 | 인천 공장 매매 시세 알려줘 | nonres_rank | 17 | 0 | 10972 |
| ▲ | M3-11-multi#1 | 인천 부평구 부평동 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·comm_market | 6 | 6 | 12874 |
| = | M3-11-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·calc_card | 2 | 8 | 7376 |
| ▲ | M3-12-ip#1 | 부산 해운대구 우동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·redev_value | 2 | 0 | 19804 |
| ▲ | M3-12-villa#1 | 부산 해운대구 우동 빌라 매매 시세 | nonres_rank | 22 | 2 | 10686 |
| ▲ | M3-12-presale#1 | 부산 해운대구 우동 분양권 거래 있어? 웃돈 얼마야? | presale_deal·area_trades | 13 | 1 | 13606 |
| = | M3-12-presale#2 | 분양권 팔면 양도세는? | rule_info·transfer_tax·rule_info | 0 | 0 | 11057 |
| = | M3-12-multi#1 | 부산 해운대구 우동 다가구 사서 월세 받으면 수익률 어때? | public_stats·comm_market·consult_topic | 2 | 5 | 19195 |
| = | M3-12-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·consult_topic·consult_topic | 2 | 11 | 9938 |
| ▲ | M3-12-land#1 | 부산 해운대구 우동 토지 시세 평당 얼마야? | nonres_rank | 5 | 0 | 10385 |
| ▲ | M3-12-land#2 | 토지 9억 사면 취득세? | acq_tax | 6 | 5 | 5830 |
| = | M3-12-warehouse#1 | 부산 창고 임대료 어때? | comm_market·public_stats | 0 | 0 | 11612 |
| ▲ | M3-13-shop#1 | 하단동 상가 매매 최근 거래 있어? | area_trades | 9 | 0 | 11680 |
| ▲ | M3-13-bld#1 | 부산 사하구 하단동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 18 | 0 | 15346 |
| ▲ | M3-13-bld#2 | 대지 평당가로 알려줘 | calc_card·calc_card·calc_card | 8 | 0 | 14097 |
| ▲ | M3-13-offi#1 | 부산 사하구 하단동 오피스텔 월세 수익률 어때? | region_lease | 7 | 6 | 9281 |
| = | M3-13-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 4 | 11 | 6414 |
| ▲ | M3-13-presale#1 | 부산 사하구 하단동 분양권 거래 있어? 웃돈 얼마야? | presale_deal·area_trades | 23 | 0 | 11878 |
| ▲ | M3-13-presale#2 | 분양권 팔면 양도세는? | rule_info·calc_card·rule_info | 9 | 1 | 10825 |
| ▲ | M3-13-apt#1 | 부산 사하구 하단동 아파트 시세 어때? | market_lookup | 17 | 2 | 8827 |
| ▲ | M3-13-apt#2 | 최근 3개월 거래는? | area_trades | 8 | 1 | 4895 |
| ▲ | M3-13-apt#3 | 전세가율은? | area_trades·area_trades·region_lease | 3 | 0 | 8978 |
| ▼ | M3-13-warehouse#1 | 부산 창고 임대료 어때? | comm_market·public_stats | 0 | 5 | 7116 |
| ▲ | M3-14-offi#1 | 범어동 오피스텔 전세 시세 | market_lookup·nonres_rank·region_lease | 6 | 0 | 14045 |
| = | M3-14-presale#1 | 대구 수성구 범어동 분양권 거래 있어? 웃돈 얼마야? | presale_deal | 0 | 0 | 8049 |
| = | M3-14-presale#2 | 분양권 팔면 양도세는? | rule_info·taxrule_calc·calc_card | 4 | 9 | 10138 |
| ▲ | M3-14-factory#1 | 대구 공장 매매 시세 알려줘 | nonres_rank | 20 | 0 | 8513 |
| ▲ | M3-14-shop#1 | 대구 수성구 범어동 상가 공실률이랑 임대료 어때? | comm_market | 17 | 0 | 7227 |
| = | M3-14-shop#2 | 상가 8억 사면 취득세? | acq_tax | 6 | 10 | 4687 |
| ▲ | M3-14-warehouse#1 | 대구 창고 임대료 어때? | comm_market·comm_market·comm_market | 2 | 1 | 7973 |
| ▲ | M3-14-villa#1 | 범어동 빌라 전세 2억 안전해? | region_lease·lease_calc | 6 | 2 | 7672 |
| = | M3-14-villa#2 | 전세가율이 몇 %야? | region_lease·market_lookup·calc_card | 1 | 5 | 7137 |
| ▲ | M3-15-land#1 | 대구 달서구 월성동 토지 시세 평당 얼마야? | nonres_rank | 3 | 0 | 11053 |
| ▲ | M3-15-land#2 | 토지 3억 사면 취득세? | rule_info | 11 | 6 | 6018 |
| = | M3-15-offi#1 | 대구 달서구 월성동 오피스텔 월세 수익률 어때? | region_lease | 1 | 8 | 11325 |
| = | M3-15-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 4 | 9 | 5726 |
| ▲ | M3-15-villa#1 | 월성동 빌라 전세 2억 안전해? | lease_calc·region_lease·rule_info | 6 | 2 | 16560 |
| = | M3-15-villa#2 | 전세가율이 몇 %야? | market_lookup·rule_info·region_lease | 1 | 5 | 7733 |
| ▲ | M3-15-apt#1 | 대구 달서구 월성동에서 3억으로 살 만한 아파트 추천 | budget_search | 36 | 3 | 12066 |
| = | M3-15-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·danji_find | 1 | 4 | 10708 |
| = | M3-15-apt#3 | 취득세까지 포함하면? | danji_find·danji_find·danji_find | 1 | 0 | 9100 |
| ▲ | M3-15-house#1 | 월성동 단독주택 사면 취득세 얼마야? 3억 | rule_info·acq_tax | 3 | 0 | 10154 |
| ▲ | M3-15-bld#1 | 대구 달서구 월성동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 7 | 0 | 5237 |
| ▲ | M3-15-bld#2 | 대지 평당가로 알려줘 | calc_card·calc_card·calc_card | 3 | 0 | 10273 |
| = | M3-16-ip#1 | 광주 남구 봉선동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·rule_info | 1 | 0 | 11772 |
| ▲ | M3-16-warehouse#1 | 광주 창고 임대료 어때? | comm_market·comm_market·comm_market | 5 | 0 | 11023 |
| ▼ | M3-16-multi#1 | 광주 남구 봉선동 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·public_stats | 0 | 8 | 11481 |
| = | M3-16-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | public_stats·comm_market | 2 | 13 | 6920 |
| ▲ | M3-16-offi#1 | 봉선동 오피스텔 전세 시세 | market_lookup | 15 | 0 | 6935 |
| = | M3-16-presale#1 | 광주 남구 봉선동 분양권 거래 있어? 웃돈 얼마야? | presale_deal | 0 | 0 | 6916 |
| = | M3-16-presale#2 | 분양권 팔면 양도세는? | rule_info·calc_card | 1 | 5 | 7474 |
| ▲ | M3-16-apt#1 | 광주 남구 봉선동에서 5억으로 살 만한 아파트 추천 | budget_search | 35 | 2 | 11189 |
| ▼ | M3-16-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·danji_find | 0 | 12 | 13676 |
| = | M3-16-apt#3 | 취득세까지 포함하면? | acq_tax·danji_find·recent_trades | 12 | 22 | 10128 |
| ▲ | M3-17-shop#1 | 광주 광산구 수완동 상가 공실률이랑 임대료 어때? | comm_market·comm_market·comm_market·nonres_rank | 9 | 1 | 7098 |
| = | M3-17-shop#2 | 상가 4억 사면 취득세? | acq_tax | 7 | 14 | 3804 |
| ▼ | M3-17-apt#1 | 광주 광산구 수완동에서 4억으로 살 만한 아파트 추천 | budget_search | 19 | 8 | 7630 |
| = | M3-17-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·recent_trades·closing_costs | 14 | 26 | 13479 |
| = | M3-17-apt#3 | 취득세까지 포함하면? | danji_find·recent_trades·acq_tax·acq_tax | 13 | 25 | 9306 |
| ▲ | M3-17-land#1 | 광주 광산구 수완동 토지 시세 평당 얼마야? | nonres_rank | 6 | 0 | 6268 |
| ▲ | M3-17-land#2 | 토지 4억 사면 취득세? | acq_tax | 6 | 0 | 4033 |
| ▲ | M3-17-factory#1 | 광주 공장 매매 시세 알려줘 | nonres_rank | 12 | 0 | 7776 |
| ▲ | M3-17-villa#1 | 광주 광산구 수완동 빌라 매매 시세 | nonres_rank | 30 | 0 | 8059 |
| ▲ | M3-17-bld#1 | 광주 광산구 수완동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 9 | 0 | 7777 |
| ▲ | M3-17-bld#2 | 대지 평당가로 알려줘 | calc_card·calc_card | 2 | 0 | 6244 |
| ▲ | M3-18-factory#1 | 대전 공장 매매 시세 알려줘 | nonres_rank | 18 | 0 | 7989 |
| ▲ | M3-18-villa#1 | 대전 유성구 도룡동 빌라 매매 시세 | nonres_rank | 7 | 1 | 5630 |
| ▲ | M3-18-bld#1 | 대전 유성구 도룡동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 19 | 0 | 6054 |
| ▲ | M3-18-bld#2 | 대지 평당가로 알려줘 | nonres_rank·nonres_rank | 17 | 0 | 6040 |
| ▲ | M3-18-land#1 | 대전 유성구 도룡동 토지 시세 평당 얼마야? | nonres_rank | 2 | 0 | 4860 |
| ▲ | M3-18-land#2 | 토지 9억 사면 취득세? | calc_card | 8 | 6 | 3860 |
| = | M3-18-ip#1 | 대전 유성구 도룡동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·redev_value | 1 | 0 | 9900 |
| = | M3-18-offi#1 | 대전 유성구 도룡동 오피스텔 월세 수익률 어때? | region_lease | 6 | 10 | 5710 |
| = | M3-18-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 4 | 12 | 4283 |
| ▲ | M3-19-house#1 | 대전 서구 둔산동 단독주택 시세 알려줘 | nonres_rank·area_trades | 8 | 1 | 8864 |
| ▼ | M3-19-multi#1 | 대전 서구 둔산동 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic | 0 | 5 | 8692 |
| = | M3-19-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | calc_card·comm_market | 4 | 12 | 5614 |
| = | M3-19-presale#1 | 대전 서구 둔산동 분양권 거래 있어? 웃돈 얼마야? | presale_deal | 0 | 1 | 4295 |
| = | M3-19-presale#2 | 분양권 팔면 양도세는? | rule_info·calc_card·rule_info | 0 | 9 | 7972 |
| ▲ | M3-19-shop#1 | 대전 서구 둔산동 상가 공실률이랑 임대료 어때? | comm_market·comm_market | 12 | 0 | 7533 |
| = | M3-19-shop#2 | 상가 5억 사면 취득세? | acq_tax | 6 | 13 | 3801 |
| ▲ | M3-19-factory#1 | 대전 공장 매매 시세 알려줘 | trade_volume | 7 | 0 | 6302 |
| ▲ | M3-19-bld#1 | 대전 서구 둔산동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 13 | 4 | 6602 |
| ▲ | M3-19-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 24 | 0 | 5409 |
| = | M3-20-offi#1 | 옥동 오피스텔 전세 시세 | market_lookup | 0 | 0 | 5589 |
| ▲ | M3-20-bld#1 | 울산 남구 옥동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 20 | 0 | 6666 |
| ▲ | M3-20-bld#2 | 대지 평당가로 알려줘 | nonres_rank·nonres_rank | 8 | 0 | 6300 |
| = | M3-20-multi#1 | 울산 남구 옥동 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·comm_market | 5 | 6 | 11071 |
| = | M3-20-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·rule_info | 2 | 11 | 6779 |
| = | M3-20-ip#1 | 울산 남구 옥동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·rule_info | 0 | 0 | 10751 |
| ▲ | M3-20-land#1 | 울산 남구 옥동 토지 시세 평당 얼마야? | nonres_rank·nonres_rank | 5 | 0 | 7512 |
| ▲ | M3-20-land#2 | 토지 5억 사면 취득세? | calc_card | 7 | 4 | 5332 |
| = | M3-20-villa#1 | 옥동 빌라 전세 2억 안전해? | building_price·market_lookup·region_lease | 1 | 3 | 11138 |
| = | M3-20-villa#2 | 전세가율이 몇 %야? | market_lookup·nonres_rank·region_lease | 1 | 5 | 6805 |
| = | M3-21-house#1 | 나성동 단독주택 사면 취득세 얼마야? 6억 | acq_tax | 7 | 9 | 6240 |
| ▲ | M3-21-land#1 | 세종 나성동 토지 시세 평당 얼마야? | nonres_rank·market_lookup | 2 | 0 | 8805 |
| = | M3-21-land#2 | 토지 6억 사면 취득세? | calc_card | 7 | 10 | 3854 |
| ▲ | M3-21-offi#1 | 나성동 오피스텔 전세 시세 | market_lookup | 9 | 3 | 7393 |
| ▲ | M3-21-warehouse#1 | 세종 창고 임대료 어때? | comm_market·comm_market·public_stats | 5 | 0 | 9754 |
| = | M3-21-presale#1 | 세종 나성동 분양권 거래 있어? 웃돈 얼마야? | presale_deal·rule_info | 0 | 1 | 8054 |
| = | M3-21-presale#2 | 분양권 팔면 양도세는? | rule_info·transfer_tax·rule_info | 0 | 4 | 8563 |
| ▲ | M3-21-villa#1 | 나성동 빌라 전세 2억 안전해? | region_lease·lease_calc·lease_calc | 2 | 1 | 10380 |
| = | M3-21-villa#2 | 전세가율이 몇 %야? | region_lease | 3 | 5 | 5823 |
| ▲ | M3-22-villa#1 | 무실동 빌라 전세 2억 안전해? | market_lookup·region_lease·lease_calc | 11 | 2 | 13263 |
| ▲ | M3-22-villa#2 | 전세가율이 몇 %야? | region_lease | 7 | 5 | 4775 |
| ▲ | M3-22-shop#1 | 강원 원주시 무실동 상가 공실률이랑 임대료 어때? | comm_market·nonres_rank | 7 | 0 | 9728 |
| = | M3-22-shop#2 | 상가 3억 사면 취득세? | acq_tax | 6 | 8 | 4506 |
| ▲ | M3-22-house#1 | 강원 원주시 무실동 단독주택 시세 알려줘 | nonres_rank | 10 | 0 | 5720 |
| = | M3-22-multi#1 | 강원 원주시 무실동 다가구 사서 월세 받으면 수익률 어때? | public_stats·comm_market·consult_topic | 5 | 7 | 11764 |
| = | M3-22-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·comm_market | 6 | 12 | 5811 |
| ▲ | M3-22-ip#1 | 강원 원주시 무실동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·redev_pick | 7 | 0 | 12207 |
| ▲ | M3-22-factory#1 | 강원 공장 매매 시세 알려줘 | nonres_rank | 21 | 0 | 8494 |
| = | M3-23-ip#1 | 강원 춘천시 퇴계동 재개발 구역 있어? 입주권 투자 어때? | redev_zone | 0 | 0 | 7573 |
| ▲ | M3-23-offi#1 | 퇴계동 오피스텔 전세 시세 | market_lookup | 11 | 0 | 7870 |
| ▼ | M3-23-villa#1 | 퇴계동 빌라 전세 2억 안전해? | lease_calc | 1 | 2 | 5620 |
| ▼ | M3-23-villa#2 | 전세가율이 몇 %야? | region_lease | 1 | 5 | 3663 |
| ▲ | M3-23-bld#1 | 강원 춘천시 퇴계동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 26 | 0 | 7818 |
| ▲ | M3-23-bld#2 | 대지 평당가로 알려줘 | nonres_rank·calc_card·nonres_rank | 16 | 0 | 12616 |
| ▲ | M3-23-land#1 | 강원 춘천시 퇴계동 토지 시세 평당 얼마야? | nonres_rank | 7 | 0 | 8928 |
| = | M3-23-land#2 | 토지 2억 사면 취득세? | acq_tax | 7 | 11 | 5693 |
| ▲ | M3-23-factory#1 | 강원 공장 매매 시세 알려줘 | nonres_rank | 23 | 0 | 10713 |
| ▲ | M3-24-shop#1 | 충북 청주시 흥덕구 복대동 상가 공실률이랑 임대료 어때? | comm_market | 7 | 1 | 7583 |
| = | M3-24-shop#2 | 상가 3억 사면 취득세? | acq_tax | 6 | 9 | 4013 |
| ▲ | M3-24-land#1 | 충북 청주시 흥덕구 복대동 토지 시세 평당 얼마야? | nonres_rank | 7 | 0 | 7247 |
| ▲ | M3-24-land#2 | 토지 3억 사면 취득세? | rule_info·acq_tax·rule_info | 9 | 7 | 7298 |
| = | M3-24-multi#1 | 충북 청주시 흥덕구 복대동 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·comm_market | 5 | 9 | 11248 |
| = | M3-24-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic | 2 | 13 | 5151 |
| ▲ | M3-24-offi#1 | 충북 청주시 흥덕구 복대동 오피스텔 월세 수익률 어때? | region_lease | 11 | 8 | 10276 |
| = | M3-24-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 4 | 9 | 4627 |
| ▲ | M3-24-bld#1 | 충북 청주시 흥덕구 복대동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 28 | 0 | 7461 |
| ▲ | M3-24-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 10 | 0 | 4547 |
| = | M3-24-warehouse#1 | 충북 창고 임대료 어때? | comm_market | 0 | 0 | 6803 |
| = | M3-25-warehouse#1 | 충남 창고 임대료 어때? | comm_market·comm_market | 0 | 0 | 6756 |
| ▲ | M3-25-bld#1 | 충남 천안시 서북구 불당동 꼬마빌딩 시세 얼마 정도야? | nonres_rank·nonres_rank | 14 | 0 | 7207 |
| ▲ | M3-25-bld#2 | 대지 평당가로 알려줘 | nonres_rank·nonres_rank·nonres_rank | 3 | 0 | 6719 |
| = | M3-25-presale#1 | 충남 천안시 서북구 불당동 분양권 거래 있어? 웃돈 얼마야? | presale_deal | 0 | 2 | 6804 |
| = | M3-25-presale#2 | 분양권 팔면 양도세는? | rule_info·calc_card·rule_info | 0 | 9 | 8226 |
| ▲ | M3-25-villa#1 | 불당동 빌라 전세 2억 안전해? | nonres_rank·region_lease·lease_calc | 3 | 3 | 11870 |
| ▼ | M3-25-villa#2 | 전세가율이 몇 %야? | region_lease·region_lease | 2 | 5 | 6264 |
| = | M3-25-ip#1 | 충남 천안시 서북구 불당동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·redev_pick | 0 | 0 | 12476 |
| ▲ | M3-25-land#1 | 충남 천안시 서북구 불당동 토지 시세 평당 얼마야? | nonres_rank | 7 | 0 | 6859 |
| = | M3-25-land#2 | 토지 5억 사면 취득세? | calc_card | 9 | 10 | 5451 |
| ▲ | M3-26-villa#1 | 효자동 빌라 전세 2억 안전해? | market_lookup·rule_info·region_lease | 4 | 3 | 13003 |
| = | M3-26-villa#2 | 전세가율이 몇 %야? | market_lookup·region_lease | 1 | 5 | 5153 |
| ▲ | M3-26-factory#1 | 전북 공장 매매 시세 알려줘 | nonres_rank | 18 | 0 | 10741 |
| ▲ | M3-26-warehouse#1 | 전북 창고 임대료 어때? | nonres_rank | 5 | 0 | 11553 |
| = | M3-26-house#1 | 효자동 단독주택 사면 취득세 얼마야? 3억 | rule_info·acq_tax | 5 | 8 | 17293 |
| ▼ | M3-26-offi#1 | 전북 전주시 완산구 효자동 오피스텔 월세 수익률 어때? | region_lease | 3 | 4 | 7328 |
| = | M3-26-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 5 | 8 | 5265 |
| = | M3-27-warehouse#1 | 전남 창고 임대료 어때? | comm_market·public_stats | 0 | 0 | 7196 |
| ▲ | M3-26-apt#1 | 전북 전주시 완산구 효자동 아파트 시세 어때? | market_lookup | 12 | 0 | 8185 |
| ▲ | M3-26-apt#2 | 최근 3개월 거래는? | area_trades | 12 | 0 | 5577 |
| ▲ | M3-26-apt#3 | 전세가율은? | market_lookup | 5 | 0 | 4321 |
| = | M3-27-ip#1 | 전남 순천시 연향동 재개발 구역 있어? 입주권 투자 어때? | redev_zone | 0 | 1 | 6841 |
| ▲ | M3-27-villa#1 | 전남 순천시 연향동 빌라 매매 시세 | nonres_rank | 7 | 0 | 6988 |
| ▲ | M3-27-bld#1 | 전남 순천시 연향동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 30 | 0 | 9134 |
| ▲ | M3-27-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 10 | 1 | 5037 |
| ▲ | M3-27-apt#1 | 전남 순천시 연향동 아파트 시세 어때? | market_lookup | 18 | 1 | 8052 |
| ▲ | M3-27-apt#2 | 최근 3개월 거래는? | area_trades | 5 | 1 | 5525 |
| ▲ | M3-27-apt#3 | 전세가율은? | region_lease | 3 | 3 | 5185 |
| = | M3-28-multi#1 | 경북 포항시 남구 지곡동 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·nonres_rank | 2 | 6 | 9613 |
| = | M3-28-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic | 2 | 13 | 3301 |
| ▲ | M3-27-multi#1 | 전남 순천시 연향동 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·comm_market | 6 | 6 | 13164 |
| = | M3-27-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·comm_market | 4 | 11 | 5198 |
| = | M3-28-house#1 | 지곡동 단독주택 사면 취득세 얼마야? 3억 | rule_info·calc_card | 7 | 8 | 9731 |
| ▲ | M3-28-shop#1 | 경북 포항시 남구 지곡동 상가 공실률이랑 임대료 어때? | comm_market | 8 | 1 | 7631 |
| = | M3-28-shop#2 | 상가 3억 사면 취득세? | acq_tax | 6 | 8 | 4215 |
| = | M3-28-warehouse#1 | 경북 창고 임대료 어때? | comm_market·public_stats | 0 | 0 | 10548 |
| = | M3-28-villa#1 | 지곡동 빌라 전세 2억 안전해? | market_lookup·consult_topic·lease_calc | 1 | 1 | 10213 |
| = | M3-28-villa#2 | 전세가율이 몇 %야? | market_lookup·region_lease | 0 | 5 | 4781 |
| = | M3-28-offi#1 | 경북 포항시 남구 지곡동 오피스텔 월세 수익률 어때? | nonres_rank·region_lease | 3 | 5 | 7885 |
| = | M3-28-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 5 | 8 | 6681 |
| ▲ | M3-29-house#1 | 경남 창원시 성산구 상남동 단독주택 시세 알려줘 | nonres_rank | 19 | 0 | 10048 |
| ▲ | M3-29-offi#1 | 경남 창원시 성산구 상남동 오피스텔 월세 수익률 어때? | public_stats·region_lease | 7 | 5 | 8918 |
| = | M3-29-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 4 | 8 | 4895 |
| ▲ | M3-29-factory#1 | 경남 공장 매매 시세 알려줘 | nonres_rank | 22 | 0 | 7938 |
| ▲ | M3-29-land#1 | 경남 창원시 성산구 상남동 토지 시세 평당 얼마야? | nonres_rank | 2 | 0 | 6315 |
| ▲ | M3-29-land#2 | 토지 4억 사면 취득세? | calc_card | 9 | 9 | 4566 |
| ▲ | M3-29-bld#1 | 경남 창원시 성산구 상남동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 14 | 0 | 13483 |
| ▲ | M3-29-bld#2 | 대지 평당가로 알려줘 | calc_card·calc_card·calc_card | 9 | 0 | 8089 |
| = | M3-29-ip#1 | 경남 창원시 성산구 상남동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·rule_info | 1 | 0 | 12051 |
| ▲ | M3-30-land#1 | 경남 김해시 장유동 토지 시세 평당 얼마야? | nonres_rank | 6 | 0 | 5470 |
| = | M3-30-land#2 | 토지 3억 사면 취득세? | rule_info·acq_tax | 8 | 10 | 6914 |
| = | M3-30-warehouse#1 | 경남 창고 임대료 어때? | comm_market·public_stats | 0 | 0 | 7668 |
| ▲ | M3-30-factory#1 | 경남 공장 매매 시세 알려줘 | nonres_rank | 21 | 4 | 10748 |
| = | M3-30-multi#1 | 경남 김해시 장유동 다가구 사서 월세 받으면 수익률 어때? | public_stats·consult_topic·comm_market | 1 | 11 | 13673 |
| = | M3-30-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·consult_topic | 3 | 9 | 5893 |
| = | M3-30-ip#1 | 경남 김해시 장유동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·rule_info | 1 | 0 | 12683 |
| ▲ | M3-30-house#1 | 경남 김해시 장유동 단독주택 시세 알려줘 | nonres_rank·area_trades | 7 | 0 | 11625 |
| ▼ | M3-31-multi#1 | 제주 제주시 노형동 다가구 사서 월세 받으면 수익률 어때? | nonres_rank·comm_market·region_stats | 7 | 10 | 13386 |
| = | M3-31-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·consult_topic | 3 | 13 | 7023 |
| = | M3-31-house#1 | 노형동 단독주택 사면 취득세 얼마야? 5억 | acq_tax | 6 | 8 | 31618 |
| ▲ | M3-31-offi#1 | 제주 제주시 노형동 오피스텔 월세 수익률 어때? | region_lease | 5 | 3 | 14276 |
| = | M3-31-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 5 | 8 | 4687 |
| ▲ | M3-31-warehouse#1 | 제주 창고 임대료 어때? | comm_market·comm_market·comm_market | 6 | 0 | 9344 |
| ▲ | M3-31-shop#1 | 노형동 상가 매매 최근 거래 있어? | area_trades | 6 | 1 | 6944 |
| ▲ | M3-31-bld#1 | 제주 제주시 노형동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 22 | 4 | 8305 |
| ▲ | M3-31-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 21 | 0 | 5205 |
| ▲ | M3-TX00#1 | 1주택자인데 서울 아파트 한 채 더 사면 취득세 얼마야? 10억 | reg_check·acq_tax | 6 | 6 | 8172 |
| ▲ | M3-TX00#2 | 조정대상지역이면? | reg_check·acq_tax | 6 | 3 | 12787 |
| = | M3-TX01#1 | 부모님께 3억 증여받으면 증여세? | calc_card | 6 | 11 | 7045 |
| = | M3-TX01#2 | 결혼자금이면 공제 있어? | rule_info | 8 | 11 | 5313 |
| ▲ | M3-TX03#1 | 종부세 1주택 공시가 15억이면 얼마야? | calc_card | 8 | 2 | 6834 |
| ▲ | M3-TX02#1 | 연봉 8천 무주택 서울 9억 아파트 대출 얼마나 돼? | loan_limit | 12 | 8 | 5756 |
| ▲ | M3-TX02#2 | 스트레스 DSR 적용하면? | loan_limit | 10 | 6 | 4302 |
| ▼ | M3-TX04#1 | 2주택자 양도세 중과 지금 적용돼? | rule_info·taxrule_calc·rule_info | 1 | 2 | 7701 |
| = | M3-TX05#1 | 생애최초 취득세 감면 조건은? | rule_info·calc_card·cy_rules | 0 | 2 | 7773 |
| = | M3-TX06#1 | 신혼부부 디딤돌 대출 한도는? | rule_info·calc_card·rule_info | 0 | 2 | 10309 |
| ▲ | M3-TX07#1 | 전세보증보험 가입 조건은? | rule_info | 6 | 1 | 7061 |
| ▲ | M3-TX07#2 | HUG랑 SGI 차이는? | rule_info·rule_info | 5 | 2 | 7727 |
| ▲ | M3-TX08#1 | 임대사업자 등록하면 뭐가 좋아? | rule_info·calc_card·rule_info | 2 | 0 | 12288 |
| = | M3-TX09#1 | 청약통장 1순위 조건 서울은? | rule_info·cy_rules·cy_rules | 4 | 9 | 15930 |
| = | M3-TX09#2 | 예치금은 얼마야? | rule_info·cy_rules | 8 | 11 | 7148 |
| ▲ | M3-CY00#1 | 서울 청약 예정 단지 알려줘 | cy_notices·cy_nearby·cy_nearby | 16 | 1 | 11077 |
| ▲ | M3-CY00#2 | 커트라인 주변 결과도 | cy_nearby·cy_nearby·cy_nearby | 57 | 1 | 8590 |
| ▲ | M3-CY01#1 | 경기 남부 청약 일정 | cy_notices·cy_nearby | 33 | 1 | 8864 |
| ▲ | M3-CY01#2 | 가점 50점이면 가능성 있어? | cy_scores·cy_nearby | 12 | 3 | 5800 |
| ▲ | M3-CY02#1 | 부산 청약 예정 | cy_notices·cy_nearby | 15 | 0 | 9323 |
| ▲ | M3-CY02#2 | 특공 넣을 수 있는지 어떻게 알아? | cy_rules | 3 | 0 | 8400 |
| = | M3-CY03#1 | 결혼 4년 아이 1명 무주택 6년 통장 8년 가점? | chungyak | 10 | 12 | 7184 |
| ▲ | M3-CY03#2 | 배우자 통장 5년 있어 | chungyak | 11 | 8 | 4973 |
| ▲ | M3-L20-0#1 | 마포구 아파트 시세 어때? | price_trend | 18 | 1 | 7652 |
| ▲ | M3-L20-0#2 | 아현동만 보면? | price_trend | 3 | 3 | 3821 |
| ▲ | M3-L20-0#3 | 마포래미안푸르지오 84 시세는? | danji_find·recent_trades·recent_trades·recent_trades·recent_trades | 36 | 2 | 9333 |
| ▲ | M3-L20-0#4 | 전세는? | danji_find·danji_compare | 13 | 2 | 5715 |
| ▲ | M3-L20-0#5 | 전세가율은? | danji_find·danji_find·recent_trades·recent_trades·recent_trades·recent_trades | 10 | 4 | 5604 |
| = | M3-L20-0#6 | 15억에 사면 취득세? | danji_find·acq_tax | 7 | 10 | 5497 |
| ▲ | M3-L20-0#7 | 1주택이 돼 | acq_tax | 7 | 3 | 3334 |
| ▲ | M3-L20-0#8 | 대출은 얼마나 나와? 연봉 1억 | danji_find·loan_limit | 13 | 9 | 6248 |
| = | M3-L20-0#9 | 무주택이야 | loan_limit | 0 | 5 | 4082 |
| ▲ | M3-L20-0#10 | 월 상환액은? | loan_limit·loan_limit | 7 | 0 | 5840 |
| = | M3-L20-0#11 | 금리 4.5% 30년이면 | calc_card·calc_card·loan_limit | 4 | 12 | 7371 |
| ▲ | M3-L20-0#12 | 그럼 필요한 현금은? | calc_card·calc_card | 5 | 2 | 6207 |
| = | M3-L20-0#13 | 중개보수 포함하면? | calc_card·calc_card | 5 | 7 | 4922 |
| = | M3-L20-0#14 | 5년 뒤 팔면 양도세는? 20억에 판다면 | transfer_tax·rule_info | 4 | 12 | 11017 |
| = | M3-L20-0#15 | 실거주 5년 했어 | rule_info·transfer_tax·rule_info | 3 | 10 | 7287 |
| = | M3-L20-0#16 | 근처 다른 단지 비교해줘 | rule_info | 0 | 0 | 3062 |
| = | M3-L20-0#17 | 학군은? | danji_find·life_info | 0 | 0 | 4569 |
| = | M3-L20-0#18 | 지하철 가까운 곳은? | near_station | 0 | 0 | 2963 |
| ▲ | M3-L20-0#19 | 재건축 예정 단지 있어? | consult_topic·redev_pick | 4 | 0 | 8697 |
| = | M3-L20-0#20 | 정리해줘 | rule_info | 0 | 0 | 4361 |
| ▲ | M3-L20-1#1 | 청약 넣고 싶어 | cy_notices·cy_nearby·cy_nearby | 15 | 0 | 11726 |
| ▲ | M3-L20-1#2 | 서울이야 | cy_notices·cy_nearby·cy_nearby | 12 | 0 | 8411 |
| ▲ | M3-L20-1#3 | 결혼 3년차 | cy_rules·cy_rules·cy_special | 2 | 1 | 7193 |
| ▲ | M3-L20-1#4 | 아이는 없어 | cy_rules·cy_special | 3 | 0 | 6442 |
| ▲ | M3-L20-1#5 | 무주택 기간 3년 | cy_rules·chungyak | 4 | 4 | 5878 |
| ▲ | M3-L20-1#6 | 통장 6년 | chungyak | 7 | 3 | 3699 |
| ▲ | M3-L20-1#7 | 배우자 통장 4년 | chungyak | 8 | 4 | 5850 |
| = | M3-L20-1#8 | 가점 몇 점이야? | chungyak | 8 | 10 | 3662 |
| ▲ | M3-L20-1#9 | 신혼특공 가능해? | rule_info·cy_rules | 6 | 4 | 6020 |
| = | M3-L20-1#10 | 소득 기준은? | rule_info | 6 | 9 | 3708 |
| ▲ | M3-L20-1#11 | 맞벌이 월 900 | cy_rules·calc_card | 5 | 2 | 5601 |
| ▲ | M3-L20-1#12 | 그럼 생애최초는? | cy_rules·cy_rules | 7 | 2 | 6372 |
| ▲ | M3-L20-1#13 | 서울 예정 단지는? | cy_notices·cy_nearby | 18 | 1 | 7656 |
| ▲ | M3-L20-1#14 | 주변 당첨 가점은? | cy_nearby | 21 | 0 | 10114 |
| = | M3-L20-1#15 | 우리 점수로 가능성은? | cy_rules·chungyak | 0 | 1 | 5663 |
| = | M3-L20-1#16 | 분양가는 얼마 정도야? | presale_notice·consult_topic | 1 | 2 | 5213 |
| ▲ | M3-L20-1#17 | 중도금 대출 되나? | rule_info·presale_notice·rule_info | 3 | 0 | 7227 |
| = | M3-L20-1#18 | 계약금은? | presale_notice | 1 | 5 | 3552 |
| = | M3-L20-1#19 | 전매제한은? | rule_info·cy_notices·rule_info | 0 | 0 | 7122 |
| ▲ | M3-L20-1#20 | 실거주 의무는? | rule_info·presale_notice·cy_rules | 2 | 0 | 6293 |
| ▲ | M3-L20-2#1 | 부산 해운대 투자할 곳 찾아 | budget_search·trade_volume | 88 | 0 | 19872 |
| ▲ | M3-L20-2#2 | 아파트로 | budget_search | 75 | 0 | 7254 |
| ▲ | M3-L20-2#3 | 4억 이하 | budget_search | 33 | 4 | 5984 |
| = | M3-L20-2#4 | 전세 끼고 사면 얼마 필요해? | market_lookup·consult_topic·calc_card | 2 | 4 | 9184 |
| ▲ | M3-L20-2#5 | 그중 거래 많은 곳은? | budget_search | 24 | 1 | 5063 |
