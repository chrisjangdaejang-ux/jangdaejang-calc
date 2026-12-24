# v2 매트릭스 기계 채점 — v2(집예보 도구) vs 일반 AI 기준답(도구 없는 같은 모델)

턴 149 · ▲ v2 수치 근거 우위 123 · = 비슷 22 · ▼ 확인 필요 4 | 장애 대체 0 · 시간 초과 0 · v2 '자료 없음' 문구 32 · v2 묻기만 1

| 표시 | 대화#턴 | 질문 | v2 도구 | v2 수치 | 기준 수치 | v2 ms |
|---|---|---|---|---|---|---|
| ▲ | M3-09-villa#1 | 민락동 빌라 전세 2억 안전해? | market_lookup·region_lease·villa_gap | 2 | 1 | 9085 |
| ▼ | M3-09-villa#2 | 전세가율이 몇 %야? | market_lookup·area_trades·region_lease | 1 | 5 | 7956 |
| ▲ | M3-09-apt#1 | 경기 의정부시 민락동에서 4억으로 살 만한 아파트 추천 | budget_search | 47 | 2 | 9087 |
| ▼ | M3-09-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·danji_find | 1 | 14 | 7150 |
| = | M3-09-apt#3 | 취득세까지 포함하면? | danji_find·danji_find·danji_find | 1 | 20 | 9027 |
| = | M4-CX3#1 | 다른 대출은 없어요. 부산 상가 5억에 사서 6억에 팔면 양도세 계산해줘 | transfer_tax | 2 | 12 | 4163 |
| ▲ | M4-CX3#2 | 필요경비는 몰라요 | transfer_tax·rule_info | 3 | 2 | 5756 |
| ▲ | M3-L20-2#1 | 부산 해운대 투자할 곳 찾아 | budget_search | 110 | 0 | 8446 |
| ▲ | M3-L20-2#2 | 아파트로 | budget_search | 60 | 0 | 6090 |
| ▲ | M3-L20-2#3 | 4억 이하 | budget_search | 47 | 4 | 6896 |
| ▲ | M3-L20-2#4 | 전세 끼고 사면 얼마 필요해? | budget_search·danji_find·danji_find | 54 | 4 | 9107 |
| ▲ | M3-L20-2#5 | 그중 거래 많은 곳은? | budget_search | 48 | 1 | 3969 |
| ▲ | M3-L20-2#6 | 연식은? | budget_search·budget_search | 44 | 8 | 5758 |
| ▲ | M3-L20-2#7 | 재건축 가능성 있는 곳은? | redev_zone·consult_topic | 3 | 1 | 6153 |
| ▲ | M3-L20-2#8 | 취득세는? | budget_search·acq_tax·acq_tax·acq_tax·acq_tax·acq_tax·acq_tax·acq_tax | 129 | 6 | 10392 |
| = | M3-L20-2#9 | 2주택이 돼 | budget_search·calc_card·rule_info | 1 | 4 | 6804 |
| ▲ | M3-L20-2#10 | 조정대상지역이야? | rule_info·reg_check | 2 | 1 | 4306 |
| = | M3-L20-2#11 | 보유세는? | calc_card·rule_info | 0 | 1 | 6116 |
| = | M3-L20-2#12 | 양도세 2년 뒤 팔면? | rule_info·transfer_tax·rule_info | 4 | 6 | 8210 |
| ▲ | M3-L20-2#13 | 빌라는 어때? | market_lookup·nonres_rank·region_lease | 87 | 3 | 7990 |
| ▲ | M3-L20-2#14 | 빌라 전세가율은? | region_lease | 22 | 3 | 3593 |
| ▲ | M3-L20-2#15 | 오피스텔은? | public_stats·region_lease | 21 | 3 | 5785 |
| ▲ | M3-L20-2#16 | 오피스텔 수익률은? | market_lookup·region_lease | 31 | 3 | 5772 |
| ▲ | M3-L20-2#17 | 상가는? | public_stats·comm_market | 20 | 3 | 6494 |
| ▲ | M3-L20-2#18 | 상가 공실률 | comm_market | 8 | 1 | 3606 |
| ▲ | M3-L20-2#19 | 결론적으로 뭐가 나아? | comm_market·region_lease | 24 | 0 | 6450 |
| ▲ | M3-L20-2#20 | 정리해줘 | public_stats·comm_market·region_lease | 25 | 0 | 8635 |
| ▲ | MX-L1#1 | 서울 마포구 아파트 전세 시세 알려줘 | market_lookup | 73 | 6 | 5423 |
| ▲ | MX-L1#2 | 84㎡ 기준으로는? | market_lookup | 61 | 1 | 3294 |
| ▲ | MX-L1#3 | 매매는 얼마야? | market_lookup | 66 | 3 | 3617 |
| ▲ | MX-L1#4 | 전세가율은 몇 %야? | market_lookup | 59 | 1 | 3220 |
| ▲ | MX-L1#5 | 그럼 갭투자 하면 얼마 필요해? | public_stats·calc_card·market_lookup | 54 | 5 | 8253 |
| ▲ | MX-L1#6 | 취득세는? | market_lookup·acq_tax·acq_tax | 93 | 3 | 6855 |
| ▲ | MX-L1#7 | 2주택이 되면 취득세 달라져? | calc_card | 14 | 6 | 4327 |
| ▲ | MX-L1#8 | 대출은 얼마나 나와? 연봉 8천 | loan_limit·loan_limit | 20 | 9 | 7879 |
| ▲ | MX-L1#9 | 아 연봉 1억이야 | loan_limit | 24 | 7 | 4715 |
| ▲ | MX-L1#10 | 마포 말고 서대문구는? | reg_check·loan_limit·acq_tax | 13 | 4 | 7154 |
| ▲ | MX-L1#11 | 서대문구 84㎡ 매매 시세 | market_lookup | 61 | 1 | 4029 |
| ▲ | MX-L1#12 | 두 곳 비교해줘 | market_lookup·market_lookup | 76 | 2 | 5039 |
| = | MX-L1#13 | 학군은 어디가 나아? | consult_topic·life_info·region_stats | 1 | 0 | 6221 |
| ▲ | MX-L1#14 | 요즘 거래량은? | price_trend | 66 | 0 | 4826 |
| ▲ | MX-L1#15 | 앞으로 오를까? | price_trend·future_plans·future_plans | 64 | 1 | 6129 |
| ▲ | MX-L1#16 | 청약으로 가는 건 어때? 무주택 7년 부양가족 2명 | cy_notices·cy_notices·cy_nearby·cy_nearby·chungyak·chungyak | 31 | 5 | 8641 |
| ▲ | MX-L1#17 | 서울 청약 예정 단지 있어? | cy_notices·cy_nearby | 41 | 2 | 6585 |
| ▲ | MX-L1#18 | 커트라인은 몇 점이야? | cy_scores | 26 | 8 | 4433 |
| = | MX-L1#19 | 내 가점으로 될까? | chungyak | 0 | 3 | 3291 |
| ▲ | MX-L1#20 | 결국 뭐가 나을까 정리해줘 | chungyak | 5 | 2 | 4138 |
| = | MX-L1#21 | 고마워 |  | 0 | 0 | 1852 |
| ▲ | M4-ST3#1 | 해운대 상가 공실률 최근 어때? | comm_market | 14 | 1 | 4765 |
| ▲ | BUY-JEJU-NOHYEONG#1 | 제주 노형동 5억 아파트 추천 | budget_search·danji_find·danji_find | 18 | 5 | 8400 |
| ▲ | M3-24-offi#1 | 충북 청주시 흥덕구 복대동 오피스텔 월세 수익률 어때? | region_lease | 28 | 8 | 5159 |
| ▲ | M3-24-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 12 | 9 | 3266 |
| ▲ | M3-05-bld#1 | 경기 성남시 분당구 정자동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 48 | 0 | 5504 |
| ▲ | M3-05-bld#2 | 대지 평당가로 알려줘 | nonres_rank·nonres_rank | 48 | 0 | 5113 |
| ▲ | M3-10-villa#1 | 송도동 빌라 전세 2억 안전해? | region_lease·rule_info | 27 | 2 | 10231 |
| ▲ | M3-10-villa#2 | 전세가율이 몇 %야? | market_lookup·region_lease | 24 | 5 | 5443 |
| ▲ | M3-08-villa#1 | 경기 화성시 동탄 빌라 매매 시세 | nonres_rank·area_trades | 85 | 0 | 9254 |
| ▲ | M3-18-bld#1 | 대전 유성구 도룡동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 86 | 0 | 5757 |
| ▲ | M3-18-bld#2 | 대지 평당가로 알려줘 | calc_card·nonres_rank·calc_card | 8 | 0 | 6790 |
| ▲ | M3-10-apt#1 | 인천 연수구 송도동에서 8억으로 살 만한 아파트 추천 | budget_search·budget_search | 48 | 7 | 8813 |
| ▼ | M3-10-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·danji_find | 4 | 13 | 7257 |
| ▲ | M3-10-apt#3 | 취득세까지 포함하면? | danji_find·recent_trades·acq_tax | 97 | 6 | 7891 |
| ▲ | M3-13-warehouse#1 | 부산 창고 임대료 어때? | nonres_rank·trade_volume | 54 | 5 | 8056 |
| ▲ | M3-08-factory#1 | 경기 공장 매매 시세 알려줘 | trade_volume·nonres_rank·nonres_rank | 44 | 1 | 10326 |
| ▲ | LAW-Q31#1 | 생애최초랑 신혼부부 특공 둘 다 넣을 수 있어? | rule_info·cy_rules | 3 | 0 | 8331 |
| ▲ | M3-20-bld#1 | 울산 남구 옥동 꼬마빌딩 시세 얼마 정도야? | nonres_rank·comm_market | 115 | 0 | 10224 |
| ▲ | M3-20-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 109 | 0 | 3992 |
| ▲ | TAX-T3#1 | 경기 양평 토지 2억 사면 취득세 얼마야? | acq_tax | 13 | 9 | 5498 |
| ▲ | CY-N05#1 | 대전 유성구 청약 예정인 곳 | cy_notices·cy_nearby | 37 | 1 | 5748 |
| ▲ | MX-X4#1 | 경기 양평 계획관리지역 땅 500평에 몇 평까지 지을 수 있어? | parcel_info·rule_info | 11 | 4 | 7221 |
| ▲ | M3-02-land#1 | 서울 마포구 아현동 토지 시세 평당 얼마야? | nonres_rank | 7 | 0 | 4519 |
| ▲ | M3-02-land#2 | 토지 15억 사면 취득세? | calc_card·acq_tax | 17 | 10 | 5140 |
| ▲ | M3-13-offi#1 | 부산 사하구 하단동 오피스텔 월세 수익률 어때? | region_lease | 30 | 6 | 4945 |
| ▲ | M3-13-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 13 | 11 | 3618 |
| ▲ | M3-26-factory#1 | 전북 공장 매매 시세 알려줘 | trade_volume | 22 | 0 | 5282 |
| ▼ | M3-28-multi#1 | 경북 포항시 남구 지곡동 다가구 사서 월세 받으면 수익률 어때? | nonres_rank·comm_market | 7 | 6 | 6783 |
| = | M3-28-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic | 4 | 13 | 4679 |
| ▲ | MX-X7#1 | 제주 노형동 아파트 최근 실거래 알려줘 | area_trades·area_trades | 85 | 0 | 6999 |
| ▲ | M3-18-offi#1 | 대전 유성구 도룡동 오피스텔 월세 수익률 어때? | region_lease | 28 | 10 | 5387 |
| = | M3-18-offi#2 | 1억 5천에 사서 월세 60 받으면? | market_lookup·calc_card | 11 | 12 | 9328 |
| ▲ | M3-02-multi#1 | 서울 마포구 아현동 다가구 사서 월세 받으면 수익률 어때? | nonres_rank·comm_market | 16 | 7 | 7932 |
| = | M3-02-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·consult_topic | 2 | 13 | 5364 |
| ▲ | LAW-Q28#1 | 분양권 있으면 무주택 아니야? | rule_info·house_count | 3 | 1 | 6746 |
| ▲ | M3-TX00#1 | 1주택자인데 서울 아파트 한 채 더 사면 취득세 얼마야? 10억 | acq_tax | 17 | 6 | 4946 |
| ▲ | M3-TX00#2 | 조정대상지역이면? | reg_check·rule_info·acq_tax | 11 | 3 | 7165 |
| ▲ | MX-L2#1 | 부산 해운대구 오피스텔 월세 얼마야? | market_lookup | 71 | 5 | 5889 |
| ▲ | MX-L2#2 | 수익률은? | public_stats·region_lease | 29 | 8 | 5818 |
| ▲ | MX-L2#3 | 1억에 사면 취득세는? | acq_tax | 21 | 6 | 3995 |
| ▲ | MX-L2#4 | 월세 60이면 수익률 다시 계산해줘 | calc_card | 9 | 8 | 3272 |
| ▲ | MX-L2#5 | 공실 3개월 가정하면? | calc_card | 15 | 6 | 3645 |
| ▲ | MX-L2#6 | 해운대 말고 수영구는? | public_stats·public_stats·comm_market | 10 | 5 | 8295 |
| ▲ | MX-L2#7 | 수영구 오피스텔 전세가율은? | region_lease | 28 | 3 | 4291 |
| ▲ | MX-L2#8 | 빌라는 어때? | market_lookup·region_lease | 69 | 3 | 5888 |
| ▲ | MX-L2#9 | 빌라 전세 안전해? | region_lease·lease_calc | 14 | 0 | 5467 |
| ▲ | MX-L2#10 | 상가는 임대료 얼마야? | comm_market | 4 | 0 | 3254 |
| ▲ | MX-L2#11 | 상가 공실률도 | comm_market | 12 | 0 | 3637 |
| ▲ | MX-L2#12 | 그럼 상가 5억에 월세 250이면? | consult_topic·nonres_rank | 109 | 10 | 7936 |
| ▲ | MX-L2#13 | 대출 3억 받으면 수익률은? 금리 4.5% | consult_topic·calc_card·rule_info | 12 | 3 | 9352 |
| ▲ | MX-L2#14 | 세금까지 생각하면? | consult_topic·rule_info·deal_calc | 7 | 0 | 10518 |
| = | MX-L2#15 | 팔 때 양도세는? 5년 보유 후 6억에 판다면 | calc_card | 8 | 15 | 3973 |
| ▲ | MX-L2#16 | 상가 말고 꼬마빌딩은 얼마야? | consult_topic·consult_topic·nonres_rank | 48 | 1 | 10884 |
| ▲ | MX-L2#17 | 해운대 꼬마빌딩 최근 거래 | nonres_rank | 122 | 0 | 5466 |
| ▲ | MX-L2#18 | 취득세는 얼마야 20억이면 | consult_topic·acq_tax | 16 | 1 | 5421 |
| ▲ | MX-L2#19 | 정리해서 어디가 제일 나아? | nonres_rank·nonres_rank·nonres_rank | 132 | 2 | 8285 |
| = | MX-L2#20 | 고마워요 |  | 0 | 0 | 1507 |
| ▲ | CY-N14#1 | 포항 청약 예정 단지 알려줘 | cy_notices·cy_nearby | 31 | 1 | 6271 |
| = | LAW-Q11#1 | 청년 특공 나이 기준 | cy_rules | 0 | 0 | 4547 |
| ▲ | M3-31-shop#1 | 노형동 상가 매매 최근 거래 있어? | nonres_rank | 38 | 1 | 5351 |
| ▲ | CY-N07#1 | 세종시 청약 넣을 만한 곳 있어? 무주택 5년 부양가족 2명 통장 8년 | cy_notices·cy_nearby·chungyak | 31 | 5 | 6430 |
| ▲ | M3-03-multi#1 | 서울 강서구 화곡동 다가구 사서 월세 받으면 수익률 어때? | nonres_rank·consult_topic | 29 | 10 | 7643 |
| = | M3-03-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·calc_card·public_stats | 5 | 13 | 7943 |
| ▲ | LAW-Q05#1 | 노부모 특공은 세대주여야 해? | cy_rules | 4 | 1 | 3936 |
| = | M3-TX06#1 | 신혼부부 디딤돌 대출 한도는? | rule_info·deal_calc·calc_card | 0 | 2 | 7255 |
| ▲ | M3-30-land#1 | 경남 김해시 장유동 토지 시세 평당 얼마야? | nonres_rank | 5 | 0 | 4817 |
| ▲ | M3-30-land#2 | 토지 3억 사면 취득세? | calc_card·acq_tax | 18 | 10 | 5468 |
| = | M3-07-ip#1 | 경기 고양시 일산서구 주엽동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·consult_topic·future_plans | 0 | 0 | 9883 |
| ▲ | LAW-Q20#1 | 서울 청약 예치금 얼마야? | cy_rules | 24 | 9 | 4345 |
| ▲ | M3-21-house#1 | 나성동 단독주택 사면 취득세 얼마야? 6억 | acq_tax | 21 | 9 | 4326 |
| ▲ | M3-03-warehouse#1 | 서울 창고 임대료 어때? | nonres_rank·comm_market·public_stats | 34 | 0 | 8665 |
| ▲ | MX-G0-1#1 | 부산 해운대구 오피스텔 투자 수익률 어때? | region_lease | 24 | 8 | 5772 |
| ▲ | CEO-LN1#1 | 연봉 6천인데 6억 집 대출 얼마나 돼? | loan_limit·loan_limit | 24 | 13 | 6562 |
| ▲ | CEO-LN1#2 | 무주택이고 서울 강서구야 | loan_limit | 12 | 6 | 4019 |
| ▲ | CEO-SW2#1 | 마포 래미안 시세 얼마야? | danji_find·recent_trades | 67 | 0 | 6876 |
| ▲ | CEO-SW2#2 | 세금은? | danji_find·acq_tax·calc_card | 21 | 0 | 7690 |
| = | CEO-SW2#3 | 양도세는? | rule_info·transfer_tax·rule_info | 1 | 2 | 8600 |
| ▲ | M3-07-apt#1 | 경기 고양시 일산서구 주엽동에서 5억으로 살 만한 아파트 추천 | budget_search | 50 | 8 | 7863 |
| ▲ | M3-07-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·recent_trades·closing_costs | 73 | 12 | 8834 |
| ▲ | M3-07-apt#3 | 취득세까지 포함하면? | danji_find·recent_trades·acq_tax | 90 | 23 | 6215 |
| = | M3-20-offi#1 | 옥동 오피스텔 전세 시세 | market_lookup·region_lease·market_lookup | 0 | 0 | 6768 |
| ▲ | M3-01-factory#1 | 서울 공장 매매 시세 알려줘 | nonres_rank | 52 | 0 | 6952 |
| ▲ | M3-25-bld#1 | 충남 천안시 서북구 불당동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 99 | 0 | 6199 |
| ▲ | M3-25-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 116 | 0 | 4790 |
| ▲ | M3-06-land#1 | 경기 수원시 영통구 영통동 토지 시세 평당 얼마야? | nonres_rank | 3 | 0 | 4095 |
| ▲ | M3-06-land#2 | 토지 6억 사면 취득세? | rule_info·acq_tax | 18 | 7 | 5433 |
| ▲ | M3-31-bld#1 | 제주 제주시 노형동 꼬마빌딩 시세 얼마 정도야? | nonres_rank | 135 | 4 | 6132 |
| ▲ | M3-31-bld#2 | 대지 평당가로 알려줘 | nonres_rank·nonres_rank | 120 | 0 | 5449 |
| ▲ | M3-02-factory#1 | 서울 공장 매매 시세 알려줘 | trade_volume·nonres_rank | 46 | 0 | 8845 |
| = | M3-12-ip#1 | 부산 해운대구 우동 재개발 구역 있어? 입주권 투자 어때? | redev_zone·redev_value | 1 | 0 | 9747 |
| ▲ | TAX-R1#1 | 대구 수성구 아파트 2019년 4억 사서 7억에 팔면 양도세 얼마? 1주 | transfer_tax·transfer_tax | 16 | 9 | 6456 |
| ▲ | M3-27-warehouse#1 | 전남 창고 임대료 어때? | nonres_rank·nonres_rank·nonres_rank | 35 | 0 | 8724 |
| ▲ | TAX-T4#1 | 부산 해운대구 오피스텔 3억 사면 취득세는? | acq_tax | 18 | 9 | 7027 |
| ▲ | LAW-Q03#1 | 신생아 특별공급 조건 알려줘 | cy_rules | 15 | 3 | 5107 |
| ▲ | M3-29-house#1 | 경남 창원시 성산구 상남동 단독주택 시세 알려줘 | nonres_rank·nonres_rank·nonres_rank | 76 | 0 | 8926 |
| ▲ | M3-07-land#1 | 경기 고양시 일산서구 주엽동 토지 시세 평당 얼마야? | nonres_rank·nonres_rank | 31 | 1 | 6911 |
| ▲ | M3-07-land#2 | 토지 5억 사면 취득세? | calc_card | 12 | 7 | 3973 |
| ▲ | M3-16-offi#1 | 봉선동 오피스텔 전세 시세 | market_lookup | 15 | 0 | 5865 |
| = | M3-16-ip#1 | 광주 남구 봉선동 재개발 구역 있어? 입주권 투자 어때? | redev_zone | 0 | 0 | 5488 |
| = | M3-25-ip#1 | 충남 천안시 서북구 불당동 재개발 구역 있어? 입주권 투자 어때? | redev_zone | 1 | 0 | 5159 |
| ▲ | M3-18-villa#1 | 대전 유성구 도룡동 빌라 매매 시세 | nonres_rank·area_trades | 79 | 1 | 7470 |
