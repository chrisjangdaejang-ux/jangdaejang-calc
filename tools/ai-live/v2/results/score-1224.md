# v2 매트릭스 기계 채점 — v2(집예보 도구) vs 일반 AI 기준답(도구 없는 같은 모델)

턴 184 · ▲ v2 수치 근거 우위 119 · = 비슷 60 · ▼ 확인 필요 5 | 장애 대체 0 · 시간 초과 0 · v2 '자료 없음' 문구 8 · v2 묻기만 5

| 표시 | 대화#턴 | 질문 | v2 도구 | v2 수치 | 기준 수치 | v2 ms |
|---|---|---|---|---|---|---|
| = | CEO-PARCEL#1 | 전남 화순군 회진리 산 23번지 시세 얼마야? | parcel_info | 0 | 0 | 9483 |
| ▲ | CEO-CEO#1 | 결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약? | cy_rules·chungyak | 4 | 4 | 10600 |
| ▲ | CEO-CEO#2 | 무주택 3년이고 부양가족은 아내 1명이야 | chungyak | 7 | 2 | 3980 |
| = | CEO-CEO#3 | 아 무주택 3년이 아니라 4년이야 | chungyak | 7 | 12 | 4359 |
| ▲ | CEO-CEO#4 | 배우자 통장은 없어요 | chungyak | 7 | 0 | 4662 |
| = | CEO-SW1#1 | 상가 건물 월세 150만원 임차할까? | consult_topic | 1 | 6 | 5984 |
| ▲ | CEO-SW1#2 | 이제 대전 청약 알려줘 | cy_notices | 17 | 0 | 4679 |
| ▲ | CEO-SW1#3 | 서울 아파트 청약은? | cy_notices | 24 | 0 | 8669 |
| ▼ | CEO-SW1#4 | 이번에는 청약 가점 계산해줘 | chungyak | 0 | 4 | 3609 |
| ▲ | CEO-SW2#1 | 마포 래미안 시세 얼마야? | danji_find·recent_trades·recent_trades·recent_trades·recent_trades | 19 | 0 | 8829 |
| ▲ | CEO-SW2#2 | 세금은? | rule_info·calc_card·calc_card | 9 | 0 | 10144 |
| = | CEO-SW2#3 | 양도세는? | transfer_tax | 1 | 1 | 4688 |
| = | CEO-TX1#1 | 6억 집 사면 2주택 되는데 취득세? | rule_info·acq_tax | 3 | 10 | 7966 |
| ▲ | CEO-TX1#2 | 마포구야 | acq_tax | 6 | 6 | 4339 |
| = | CEO-TX1#3 | 대출은 얼마나 나와? | loan_limit | 0 | 5 | 4680 |
| = | CEO-LN1#1 | 연봉 6천인데 6억 집 대출 얼마나 돼? | loan_limit·rule_info | 2 | 13 | 7903 |
| ▲ | CEO-LN1#2 | 무주택이고 서울 강서구야 | loan_limit | 11 | 10 | 5076 |
| = | CEO-LN2#1 | 6억 집 대출 대충 얼마야? | loan_limit | 8 | 10 | 5396 |
| = | LAW-Q00#1 | 신혼부부 특별공급 소득 기준이 어떻게 돼? | cy_rules·cy_rules | 3 | 9 | 6415 |
| = | CEO-MS#1 | 결혼 안 했어요. 미혼이고 무주택 5년, 부양가족 없어요, 통장 7년이면 | chungyak | 9 | 16 | 4985 |
| ▲ | CEO-MS#2 | 청약통장 7년이 아니라 해지했어요 | chungyak | 9 | 8 | 5485 |
| ▲ | LAW-Q01#1 | 맞벌이면 신혼부부 특공 소득 기준 달라? | cy_rules·cy_rules | 6 | 0 | 6335 |
| ▲ | LAW-Q02#1 | 신생아 특공 민영주택에도 있어? | rule_info·cy_rules | 8 | 0 | 7285 |
| ▲ | LAW-Q03#1 | 신생아 특별공급 조건 알려줘 | cy_rules | 14 | 0 | 6369 |
| ▲ | LAW-Q04#1 | 노부모 부양 특공 실제로 같이 살아야 해? | cy_rules | 2 | 1 | 4496 |
| ▲ | LAW-Q05#1 | 노부모 특공은 세대주여야 해? | cy_rules·cy_rules | 3 | 0 | 7299 |
| ▲ | LAW-Q06#1 | 생애최초 특공 소득세 5년 납부 조건이 뭐야? | rule_info | 4 | 3 | 6080 |
| ▲ | LAW-Q07#1 | 생애최초 특별공급 1인 가구도 돼? | rule_info·cy_rules | 3 | 1 | 7049 |
| = | LAW-Q08#1 | 다자녀 특공 자녀 몇 명부터야? | cy_rules | 1 | 0 | 4162 |
| = | LAW-Q09#1 | 다자녀 특별공급 배점표 알려줘 | cy_rules·rule_info | 3 | 28 | 6941 |
| ▲ | LAW-Q10#1 | 청년 특별공급 민영도 있어? | rule_info·cy_rules | 2 | 0 | 7325 |
| = | LAW-Q11#1 | 청년 특공 나이 기준 | cy_rules | 1 | 0 | 4862 |
| ▲ | LAW-Q12#1 | 기관추천 특공 대상이 누구야? | cy_rules | 2 | 0 | 5050 |
| = | LAW-Q14#1 | 이전기관 종사자 특별공급이 뭐야? | rule_info | 0 | 0 | 6007 |
| = | LAW-Q13#1 | 중소기업 다니는데 기관추천 특공 가능해? | rule_info·cy_rules·cy_rules | 1 | 2 | 9291 |
| ▲ | LAW-Q15#1 | 특별공급 종류 뭐 있어? | rule_info·cy_rules | 2 | 0 | 8543 |
| = | LAW-Q16#1 | 민영주택 1순위 조건 | rule_info·cy_rules | 2 | 6 | 7500 |
| ▲ | LAW-Q17#1 | 투기과열지구 1순위는 세대주만 돼? | rule_info·cy_rules | 3 | 0 | 8020 |
| = | LAW-Q18#1 | 가점제 추첨제 비율 알려줘 | rule_info·cy_rules | 24 | 25 | 8515 |
| ▲ | LAW-Q19#1 | 85㎡ 초과는 추첨제 비율이 얼마야? | rule_info·cy_rules | 8 | 2 | 6591 |
| ▲ | LAW-Q20#1 | 서울 청약 예치금 얼마야? | rule_info·cy_rules | 8 | 7 | 6490 |
| ▲ | LAW-Q21#1 | 지방 102㎡ 예치금 | rule_info·cy_rules | 5 | 5 | 8709 |
| ▲ | LAW-Q22#1 | 무주택 기간은 언제부터 계산해? | rule_info·cy_rules | 2 | 0 | 7198 |
| ▲ | LAW-Q23#1 | 부모님 집이 있으면 무주택 아니야? 무주택 예외 | rule_info·cy_rules | 3 | 0 | 7460 |
| = | LAW-Q24#1 | 소형 저가주택 있으면 무주택으로 인정돼? | rule_info·cy_rules | 0 | 0 | 8252 |
| ▲ | LAW-Q25#1 | 부양가족 인정 기준 | cy_rules | 5 | 2 | 5943 |
| ▲ | LAW-Q26#1 | 30세 넘은 자녀도 부양가족 인정돼? | rule_info·cy_rules | 4 | 0 | 6277 |
| ▼ | LAW-Q27#1 | 재당첨 제한 기간은? | cy_rules | 0 | 2 | 3709 |
| ▲ | LAW-Q28#1 | 분양권 있으면 무주택 아니야? | rule_info·cy_rules | 3 | 1 | 6918 |
| = | LAW-Q29#1 | 배우자가 집 있으면 신혼부부 특공 못 넣어? | cy_rules | 1 | 0 | 5822 |
| ▲ | LAW-Q30#1 | 혼인 7년 넘으면 신혼 특공 안 돼? | cy_rules | 2 | 2 | 4782 |
| ▲ | LAW-Q31#1 | 생애최초랑 신혼부부 특공 둘 다 넣을 수 있어? | cy_rules·cy_rules | 2 | 0 | 9007 |
| = | TAX-T0#1 | 대전 오피스텔 1억 8천에 사면 취득세? | acq_tax | 8 | 9 | 7003 |
| = | TAX-T1#1 | 대구 꼬마빌딩 25억 사면 취득세 얼마야? | acq_tax | 7 | 12 | 4800 |
| = | TAX-T2#1 | 서울 강남구 상가 12억 사면 취득세? | acq_tax | 5 | 12 | 4991 |
| = | TAX-T3#1 | 경기 양평 토지 2억 사면 취득세 얼마야? | acq_tax | 6 | 9 | 4188 |
| = | TAX-T4#1 | 부산 해운대구 오피스텔 3억 사면 취득세는? | acq_tax | 6 | 10 | 4856 |
| ▲ | TAX-T5#1 | 서울 마포구 아파트 9억 사면 취득세 얼마야? 1주택 | acq_tax | 7 | 2 | 5558 |
| = | TAX-T6#1 | 인천 연수구 아파트 6억 2주택 되면 취득세? | acq_tax·reg_check | 4 | 9 | 6581 |
| = | TAX-T7#1 | 부산 수영구 상가 5억에 사서 5년 뒤 6억에 팔면 양도세 얼마야? | transfer_tax | 9 | 12 | 5734 |
| ▲ | TAX-T8#1 | 서울 마포구 아파트 2017년 6억에 사서 지금 12억에 팔면 양도세?  | transfer_tax | 4 | 1 | 5244 |
| = | TAX-T9#1 | 대구 수성구 빌라 2억 사면 취득세? | acq_tax·rule_info | 1 | 9 | 6888 |
| = | TAX-N0#1 | 광주 서구 상가 3억 5천 사면 취득세 얼마야? | acq_tax | 8 | 11 | 4914 |
| = | TAX-N1#1 | 경남 창원 오피스텔 1억 2천 사면 취득세? | acq_tax | 8 | 10 | 6267 |
| = | TAX-N2#1 | 충북 청주 토지 8천만원 사면 취득세는? | acq_tax | 6 | 10 | 5102 |
| = | TAX-N4#1 | 전북 전주 상가 2억 사면 취득세랑 농특세 다 합치면? | acq_tax | 7 | 13 | 4964 |
| ▲ | TAX-N3#1 | 서울 성동구 근린생활시설 건물 30억 사면 취득세 얼마? | acq_tax | 13 | 12 | 4682 |
| = | TAX-N5#1 | 제주 토지 5억 사면 취득세? | acq_tax | 6 | 7 | 5574 |
| = | TAX-R0#1 | 경기 성남 분당 아파트 2015년 5억에 사서 지금 11억에 팔면 양도세 | transfer_tax | 11 | 12 | 6669 |
| = | TAX-R1#1 | 대구 수성구 아파트 2019년 4억 사서 7억에 팔면 양도세 얼마? 1주 | transfer_tax | 6 | 12 | 5414 |
| = | TAX-R2#1 | 서울 송파구 아파트 2018년 8억에 사서 15억에 팔면 양도세? 1주택 | transfer_tax | 8 | 25 | 5449 |
| ▲ | TAX-R3#1 | 부산 해운대 아파트 2020년 3억 사서 5억 팔면 양도세? 1주택인데  | transfer_tax | 15 | 8 | 7608 |
| ▲ | CY-N00#1 | 서울 노원구 신혼부부인데 청약 넣을 만한 곳 있어? | cy_notices·cy_special·cy_special | 10 | 0 | 9428 |
| ▲ | CY-N01#1 | 부산 해운대 분양 예정 있어? 가점 50점이면 될까 | cy_notices·cy_scores·cy_nearby | 40 | 4 | 8903 |
| ▲ | CY-N02#1 | 대구 수성구 청약 예정 단지랑 커트라인 알려줘 | cy_notices·cy_scores·cy_scores | 2 | 1 | 7692 |
| ▲ | CY-N04#1 | 광주 북구 청약 일정 있어? | cy_notices | 5 | 0 | 4763 |
| ▲ | CY-N03#1 | 인천 송도 생애최초로 청약하려는데 어디 있어? | budget_search·cy_notices·cy_rules | 2 | 0 | 7955 |
| ▲ | CY-N05#1 | 대전 유성구 청약 예정인 곳 | cy_notices | 9 | 1 | 4899 |
| ▲ | CY-N06#1 | 울산 남구 아파트 분양 예정 있어? | cy_notices | 3 | 1 | 5290 |
| ▲ | CY-N07#1 | 세종시 청약 넣을 만한 곳 있어? 무주택 5년 부양가족 2명 통장 8년 | cy_notices·chungyak·cy_scores | 11 | 5 | 9155 |
| ▲ | CY-N08#1 | 화성 동탄 청약 커트라인 얼마야? | cy_scores·cy_scores·cy_scores | 6 | 0 | 7930 |
| ▲ | CY-N09#1 | 강원 원주 청약 예정 단지 있어? | cy_notices | 2 | 1 | 3845 |
| ▲ | CY-N10#1 | 청주 청약 예정 있어? | cy_notices | 14 | 1 | 6660 |
| ▲ | CY-N11#1 | 천안 청약 넣을 만한 곳 | cy_notices | 2 | 0 | 4588 |
| ▲ | CY-N12#1 | 전주 분양 예정 아파트 있어? | cy_notices | 3 | 1 | 5634 |
| ▲ | CY-N13#1 | 순천 청약 일정 | cy_notices | 3 | 1 | 6013 |
| ▲ | CY-N14#1 | 포항 청약 예정 단지 알려줘 | cy_notices | 4 | 1 | 5911 |
| = | CY-N15#1 | 창원 청약 커트라인 얼마 정도야? | cy_scores·rule_info | 0 | 0 | 7519 |
| ▲ | CY-N16#1 | 제주시 청약 예정 있어? | cy_notices | 2 | 1 | 4247 |
| ▲ | MX-G0-0#1 | 서울 마포구 오피스텔 투자 수익률 어때? | region_lease | 9 | 5 | 5505 |
| ▲ | MX-G0-1#1 | 부산 해운대구 오피스텔 투자 수익률 어때? | region_lease | 9 | 5 | 6046 |
| = | MX-G0-2#1 | 대구 수성구 오피스텔 투자 수익률 어때? | comm_market | 5 | 6 | 5142 |
| ▲ | MX-G0-3#1 | 인천 연수구 오피스텔 투자 수익률 어때? | region_lease | 7 | 4 | 5466 |
| ▲ | MX-G1-0#1 | 대전 유성구 빌라 전세 들어가도 안전할까? | region_lease·region_stats·rule_info | 10 | 0 | 9464 |
| ▲ | MX-G1-1#1 | 경기 수원시 영통구 빌라 전세 들어가도 안전할까? | region_lease·calc_card | 9 | 0 | 10303 |
| ▲ | MX-G1-2#1 | 광주 서구 빌라 전세 들어가도 안전할까? | region_lease·region_stats·public_stats | 2 | 0 | 8200 |
| ▲ | MX-G1-3#1 | 울산 남구 빌라 전세 들어가도 안전할까? | region_lease | 5 | 0 | 5859 |
| ▲ | MX-G2-1#1 | 전북 전주시 완산구 아파트 전세가율 높은 단지 어디야? | region_lease | 25 | 0 | 6188 |
| ▲ | MX-G2-0#1 | 충북 청주시 흥덕구 아파트 전세가율 높은 단지 어디야? | region_lease | 38 | 6 | 7248 |
| ▲ | MX-G2-2#1 | 경남 창원시 성산구 아파트 전세가율 높은 단지 어디야? | region_lease | 29 | 0 | 8022 |
| ▲ | MX-G2-3#1 | 강원 원주시 아파트 전세가율 높은 단지 어디야? | region_lease | 27 | 0 | 7471 |
| ▲ | MX-G3-1#1 | 부산 해운대구 빌라 전세가율 높은 동네 알려줘 | region_lease | 27 | 4 | 5948 |
| ▲ | MX-G3-0#1 | 서울 마포구 빌라 전세가율 높은 동네 알려줘 | region_lease | 30 | 0 | 6381 |
| ▲ | MX-G3-2#1 | 대구 수성구 빌라 전세가율 높은 동네 알려줘 | region_lease | 25 | 0 | 6248 |
| ▲ | MX-G3-3#1 | 인천 연수구 빌라 전세가율 높은 동네 알려줘 | region_lease | 13 | 1 | 6371 |
| ▲ | MX-G4-1#1 | 경기 수원시 영통구 오피스텔 전세가율 어느 정도야? | region_lease | 6 | 1 | 6863 |
| ▲ | MX-G4-0#1 | 대전 유성구 오피스텔 전세가율 어느 정도야? | region_lease | 5 | 4 | 6830 |
| ▲ | MX-G4-2#1 | 광주 서구 오피스텔 전세가율 어느 정도야? | region_lease | 9 | 1 | 6428 |
| ▲ | MX-G4-3#1 | 울산 남구 오피스텔 전세가율 어느 정도야? | region_lease | 7 | 1 | 6207 |
| ▼ | MX-G5-1#1 | 전북 전주시 완산구 다가구 사서 월세 받으면 수익률 어때? | consult_topic | 0 | 7 | 5989 |
| = | MX-G5-0#1 | 충북 청주시 흥덕구 다가구 사서 월세 받으면 수익률 어때? | nonres_rank·region_stats | 6 | 9 | 7670 |
| = | MX-G5-2#1 | 경남 창원시 성산구 다가구 사서 월세 받으면 수익률 어때? | consult_topic·public_stats·region_stats | 4 | 7 | 10522 |
| ▼ | MX-G5-3#1 | 강원 원주시 다가구 사서 월세 받으면 수익률 어때? | public_stats·comm_market·comm_market | 1 | 7 | 9989 |
| ▲ | MX-X0#1 | 서울 성북구 재개발 입주권 사면 취득세 얼마야? 권리가액 4억에 프리미엄 | rule_info·acq_tax·acq_tax | 8 | 0 | 13458 |
| = | MX-X1#1 | 부산 분양권 7억에 사면 세금 어떻게 돼? | rule_info·calc_card·rule_info | 3 | 4 | 13152 |
| = | MX-X3#1 | 대구 꼬마빌딩 25억 사면 취득세 얼마야? | acq_tax | 7 | 11 | 5653 |
| ▲ | MX-X2#1 | 대전 오피스텔 1억 8천에 사면 취득세? | acq_tax | 11 | 1 | 6733 |
| ▲ | MX-X4#1 | 경기 양평 계획관리지역 땅 500평에 몇 평까지 지을 수 있어? | rule_info | 2 | 2 | 7914 |
| = | MX-X5#1 | 충남 천안 자연녹지 땅 200평이면 건물 얼마나 지어? | calc_card·rule_info·calc_card | 2 | 6 | 12790 |
| ▲ | MX-X6#1 | 세종 나성동 빌라 최근 거래 알려줘 | area_trades | 9 | 0 | 6498 |
| ▲ | MX-X7#1 | 제주 노형동 아파트 최근 실거래 알려줘 | area_trades | 25 | 1 | 6467 |
| ▲ | MX-X8#1 | 부산 서면 상가 임대료 얼마야? | nonres_rank·comm_market | 7 | 4 | 9083 |
| ▲ | MX-X9#1 | 대전 둔산동 상가 공실률 어때? | comm_market | 4 | 0 | 6778 |
| ▲ | MX-L2#1 | 부산 해운대구 오피스텔 월세 얼마야? | market_lookup | 14 | 4 | 5473 |
| ▲ | MX-L2#2 | 수익률은? | region_lease | 9 | 4 | 4816 |
| = | MX-L2#3 | 1억에 사면 취득세는? | acq_tax | 6 | 9 | 2948 |
| = | MX-L2#4 | 월세 60이면 수익률 다시 계산해줘 | calc_card | 4 | 6 | 3435 |
| = | MX-L2#5 | 공실 3개월 가정하면? | calc_card | 3 | 5 | 4092 |
| ▼ | MX-L2#6 | 해운대 말고 수영구는? | consult_topic·consult_topic·calc_card | 3 | 4 | 9056 |
| ▲ | MX-L2#7 | 수영구 오피스텔 전세가율은? | region_lease | 6 | 3 | 7466 |
| ▲ | MX-L2#8 | 빌라는 어때? | region_lease | 10 | 3 | 4413 |
| ▲ | MX-L2#9 | 빌라 전세 안전해? | region_lease·lease_calc | 3 | 0 | 5583 |
| ▲ | MX-L2#10 | 상가는 임대료 얼마야? | comm_market | 3 | 0 | 3444 |
| ▲ | MX-L2#11 | 상가 공실률도 | comm_market | 8 | 0 | 4105 |
| = | MX-L2#12 | 그럼 상가 5억에 월세 250이면? | consult_topic | 4 | 8 | 3716 |
| = | MX-L2#13 | 대출 3억 받으면 수익률은? 금리 4.5% | consult_topic·calc_card·rule_info | 1 | 9 | 8869 |
| ▲ | MX-L2#14 | 세금까지 생각하면? | consult_topic·calc_card·comm_market | 8 | 0 | 8817 |
| ▲ | MX-L2#15 | 팔 때 양도세는? 5년 보유 후 6억에 판다면 | consult_topic·rule_info·transfer_tax | 6 | 0 | 8508 |
| ▲ | MX-L2#16 | 상가 말고 꼬마빌딩은 얼마야? | consult_topic·transfer_tax | 7 | 1 | 6325 |
| ▲ | MX-L2#17 | 해운대 꼬마빌딩 최근 거래 | area_trades | 25 | 1 | 5588 |
| ▲ | MX-L2#18 | 취득세는 얼마야 20억이면 | acq_tax | 11 | 5 | 4239 |
| ▲ | MX-L2#19 | 정리해서 어디가 제일 나아? | consult_topic·comm_market·nonres_rank | 25 | 5 | 9160 |
| = | MX-L2#20 | 고마워요 |  | 0 | 0 | 1566 |
| ▲ | MX-L1#1 | 서울 마포구 아파트 전세 시세 알려줘 | market_lookup | 15 | 7 | 6899 |
| ▲ | MX-L1#2 | 84㎡ 기준으로는? | market_lookup | 6 | 3 | 3620 |
| ▲ | MX-L1#3 | 매매는 얼마야? | market_lookup | 6 | 1 | 3782 |
| ▲ | MX-L1#4 | 전세가율은 몇 %야? | market_lookup | 3 | 3 | 3359 |
| = | MX-L1#5 | 그럼 갭투자 하면 얼마 필요해? | consult_topic·region_lease·calc_card | 0 | 5 | 9875 |
| = | MX-L1#6 | 취득세는? | calc_card·acq_tax·reg_check | 0 | 0 | 9554 |
| = | MX-L1#7 | 2주택이 되면 취득세 달라져? | rule_info·acq_tax·rule_info | 0 | 0 | 8039 |
| = | MX-L1#8 | 대출은 얼마나 나와? 연봉 8천 | loan_limit | 0 | 6 | 2901 |
| = | MX-L1#9 | 아 연봉 1억이야 | rule_info·loan_limit | 1 | 7 | 5139 |
| = | MX-L1#10 | 마포 말고 서대문구는? | loan_limit·loan_limit | 1 | 3 | 5911 |
| ▲ | MX-L1#11 | 서대문구 84㎡ 매매 시세 | market_lookup | 6 | 3 | 3716 |
| ▲ | MX-L1#12 | 두 곳 비교해줘 | market_lookup·market_lookup | 11 | 5 | 5157 |
| = | MX-L1#13 | 학군은 어디가 나아? | market_lookup·life_info·consult_topic | 0 | 0 | 9583 |
| ▲ | MX-L1#14 | 요즘 거래량은? | trade_volume·trade_volume | 17 | 2 | 7486 |
| ▲ | MX-L1#15 | 앞으로 오를까? | price_trend·market_temp·market_temp | 15 | 1 | 6704 |
| = | MX-L1#16 | 청약으로 가는 건 어때? 무주택 7년 부양가족 2명 | chungyak·cy_rules | 2 | 7 | 6617 |
| ▲ | MX-L1#17 | 서울 청약 예정 단지 있어? | cy_notices | 15 | 3 | 5607 |
| ▲ | MX-L1#18 | 커트라인은 몇 점이야? | cy_nearby | 8 | 4 | 5159 |
| = | MX-L1#19 | 내 가점으로 될까? | cy_nearby·chungyak·chungyak | 4 | 7 | 6746 |
| ▲ | MX-L1#20 | 결국 뭐가 나을까 정리해줘 | rule_info·chungyak·cy_rules | 2 | 2 | 9271 |
| = | MX-L1#21 | 고마워 |  | 0 | 0 | 1725 |
| ▲ | BUY-SANGGYE#1 | 상계동에서 5억원으로 투자하면 좋을 아파트는? | budget_search | 50 | 6 | 8985 |
| ▲ | BUY-SANGGYE#2 | 현금 5억이야. 대출은 안 쓸래 | consult_topic·budget_search·danji_find·danji_find·danji_find·danji_find·danji_find | 43 | 6 | 11452 |
| ▲ | BUY-GWANGMYEONG-GAP#1 | 광명 철산동 6억 갭투자 할만한 곳 | budget_search·danji_find·recent_trades | 16 | 9 | 11886 |
| ▲ | BUY-DAEGU-BEOMEO#1 | 대구 수성구 범어동 7억으로 살만한 아파트 | budget_search | 47 | 8 | 8258 |
| ▲ | BUY-BUSAN-JWADONG#1 | 부산 해운대 좌동 4억 투자용 아파트 추천해줘 | budget_search·danji_find·danji_find | 41 | 2 | 11963 |
| = | BUY-BUSAN-JWADONG#2 | 전세 끼고 사면 실제로 얼마 필요해? | villa_gap·danji_find·danji_find | 0 | 3 | 6836 |
| ▲ | BUY-DAEJEON-YUSEONG#1 | 대전 유성구 3억으로 투자할 아파트 추천 | budget_search·budget_search | 51 | 7 | 11372 |
| ▲ | BUY-SUWON-YEONGTONG#1 | 수원 영통 6억 이하 실거주 겸 투자 아파트 알려줘 | budget_search·budget_search | 38 | 4 | 10507 |
| ▲ | BUY-INCHEON-SONGDO#1 | 송도동 8억으로 신혼집 겸 투자할 아파트 | budget_search·budget_search | 52 | 6 | 12941 |
| ▲ | BUY-GWANGJU-BONGSEON#1 | 광주 남구 봉선동 학군 좋은 5억대 아파트 | home_search·budget_search·school_info | 19 | 6 | 18690 |
| ▲ | BUY-ULSAN-OKDONG#1 | 울산 옥동 4억 아파트 뭐가 좋아? | budget_search | 29 | 6 | 11266 |
| ▲ | BUY-JEJU-NOHYEONG#1 | 제주 노형동 5억 아파트 추천 | budget_search·danji_find·budget_search | 11 | 2 | 8995 |
| ▲ | BUY-CHEONGJU#1 | 청주 복대동 2억대 소형 아파트 투자 | budget_search·market_temp·danji_find | 42 | 1 | 13607 |
| ▲ | BUY-SEOUL-MAPO-JEONSE#1 | 마포구 아현동 전세 6억 이하 아파트 찾아줘 | budget_search | 11 | 5 | 7880 |
| ▲ | BUY-SEOUL-MAPO-JEONSE#2 | 역에서 가까운 순으로 | budget_search | 18 | 3 | 6062 |
| = | BUY-SINSA-AMB#1 | 신사동 15억 아파트 추천 | budget_search | 1 | 4 | 7065 |
| ▲ | BUY-SINSA-AMB#2 | 강남 신사동이요 | budget_search | 10 | 3 | 4523 |
| ▲ | BUY-VILLA-WOLSE#1 | 상계동 빌라 월세 100만원 이하 | budget_search | 20 | 5 | 7627 |
| ▲ | CEO-DJCY#1 | 대전 청약 예정인 곳 있어? | cy_notices | 16 | 1 | 6039 |
| ▲ | CEO-DJCY#2 | 커트라인 가늠할 수 있게 주변 청약 결과도 보여줘 | cy_nearby | 37 | 0 | 6832 |
