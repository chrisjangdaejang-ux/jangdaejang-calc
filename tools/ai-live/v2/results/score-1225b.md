# v2 매트릭스 기계 채점 — v2(집예보 도구) vs 일반 AI 기준답(도구 없는 같은 모델)

턴 122 · ▲ v2 수치 근거 우위 84 · = 비슷 30 · ▼ 확인 필요 8 | 장애 대체 0 · 시간 초과 0 · v2 '자료 없음' 문구 35 · v2 묻기만 4

| 표시 | 대화#턴 | 질문 | v2 도구 | v2 수치 | 기준 수치 | v2 ms |
|---|---|---|---|---|---|---|
| ▲ | BUY-SUWON-YEONGTONG#1 | 수원 영통 6억 이하 실거주 겸 투자 아파트 알려줘 | budget_search | 45 | 7 | 9441 |
| ▲ | M3-02-apt#1 | 서울 마포구 아현동에서 15억으로 살 만한 아파트 추천 | budget_search | 24 | 11 | 7701 |
| ▲ | M3-02-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | calc_card·budget_search·danji_find·danji_find·danji_find | 20 | 19 | 8898 |
| = | M3-02-apt#3 | 취득세까지 포함하면? | danji_find·danji_find·danji_find | 6 | 19 | 7040 |
| ▲ | M3-08-multi#1 | 경기 화성시 동탄 다가구 사서 월세 받으면 수익률 어때? | nonres_rank·public_stats | 33 | 6 | 7417 |
| = | M3-08-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic | 2 | 10 | 4804 |
| = | M3-09-villa#1 | 민락동 빌라 전세 2억 안전해? | market_lookup·region_lease·lease_calc | 1 | 1 | 9972 |
| ▼ | M3-09-villa#2 | 전세가율이 몇 %야? | market_lookup·region_lease·area_trades | 0 | 5 | 6166 |
| ▲ | M3-09-apt#1 | 경기 의정부시 민락동에서 4억으로 살 만한 아파트 추천 | budget_search | 49 | 2 | 8450 |
| ▼ | M3-09-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | danji_find·danji_find·danji_find | 0 | 14 | 7851 |
| ▲ | M3-09-apt#3 | 취득세까지 포함하면? | budget_search·danji_find·danji_find·danji_find·danji_find·danji_find·acq_tax·acq_tax·acq_tax·acq_tax·acq_tax | 104 | 20 | 15613 |
| ▲ | M3-10-presale#1 | 인천 연수구 송도동 분양권 거래 있어? 웃돈 얼마야? | presale_deal·presale_deal·presale_deal·presale_deal·presale_deal·presale_deal·presale_deal | 19 | 1 | 9785 |
| = | M3-10-presale#2 | 분양권 팔면 양도세는? | rule_info | 3 | 7 | 5139 |
| ▲ | M3-10-apt#1 | 인천 연수구 송도동에서 8억으로 살 만한 아파트 추천 | budget_search·budget_search·danji_find | 46 | 7 | 12932 |
| ▲ | M3-10-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | budget_search·danji_find·danji_find·danji_find·danji_find·recent_trades·recent_trades·recent_trades·recent_trades | 120 | 13 | 15299 |
| ▲ | M3-10-apt#3 | 취득세까지 포함하면? | acq_tax·acq_tax·acq_tax | 62 | 6 | 11989 |
| ▲ | M3-13-warehouse#1 | 부산 창고 임대료 어때? | nonres_rank·trade_volume | 52 | 5 | 9311 |
| = | M3-16-multi#1 | 광주 남구 봉선동 다가구 사서 월세 받으면 수익률 어때? | public_stats·nonres_rank·comm_market | 1 | 8 | 9098 |
| = | M3-16-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic | 3 | 13 | 4294 |
| ▲ | M3-16-apt#1 | 광주 남구 봉선동에서 5억으로 살 만한 아파트 추천 | budget_search | 46 | 2 | 9176 |
| ▲ | M3-16-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | market_lookup·nonres_rank·consult_topic | 94 | 12 | 8977 |
| = | M3-16-apt#3 | 취득세까지 포함하면? | calc_card·acq_tax·calc_card | 21 | 22 | 10471 |
| ▲ | M3-17-apt#1 | 광주 광산구 수완동에서 4억으로 살 만한 아파트 추천 | budget_search·budget_search | 12 | 8 | 7384 |
| = | M3-17-apt#2 | 전세 끼고 사면 실제로 얼마 필요해? | consult_topic·budget_search·danji_find | 21 | 26 | 8620 |
| ▲ | M3-17-apt#3 | 취득세까지 포함하면? | danji_find·recent_trades·acq_tax | 79 | 25 | 10340 |
| ▲ | M3-19-multi#1 | 대전 서구 둔산동 다가구 사서 월세 받으면 수익률 어때? | market_lookup·nonres_rank·nonres_rank | 109 | 5 | 9568 |
| = | M3-19-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·consult_topic | 2 | 12 | 5379 |
| ▲ | M3-23-villa#1 | 퇴계동 빌라 전세 2억 안전해? | region_lease·rule_info·lease_calc | 32 | 2 | 9940 |
| ▲ | M3-23-villa#2 | 전세가율이 몇 %야? | region_lease | 28 | 5 | 3581 |
| ▲ | M3-25-villa#1 | 불당동 빌라 전세 2억 안전해? | region_lease·market_lookup·nonres_rank | 8 | 3 | 9491 |
| ▲ | M3-25-villa#2 | 전세가율이 몇 %야? | region_lease·region_lease | 9 | 5 | 5033 |
| ▲ | M3-26-offi#1 | 전북 전주시 완산구 효자동 오피스텔 월세 수익률 어때? | region_lease | 32 | 4 | 5297 |
| ▲ | M3-26-offi#2 | 1억 5천에 사서 월세 60 받으면? | calc_card | 12 | 8 | 3581 |
| = | M3-31-multi#1 | 제주 제주시 노형동 다가구 사서 월세 받으면 수익률 어때? | nonres_rank·comm_market·consult_topic | 6 | 10 | 10128 |
| = | M3-31-multi#2 | 임대 가능 비율 90%로 다시 계산해줘 | consult_topic·consult_topic | 2 | 13 | 6101 |
| = | M3-TX04#1 | 2주택자 양도세 중과 지금 적용돼? | rule_info·news_rates·rule_info | 1 | 2 | 8065 |
| ▲ | TAX-R1#1 | 대구 수성구 아파트 2019년 4억 사서 7억에 팔면 양도세 얼마? 1주 | transfer_tax·transfer_tax | 20 | 9 | 7065 |
| ▲ | CEO-CEO#1 | 결혼 2년, 청약저축 본인 7년2개월, 성남 분당, 어떤 청약? | cy_notices·cy_nearby·chungyak | 60 | 3 | 9687 |
| ▲ | CEO-CEO#2 | 무주택 3년이고 부양가족은 아내 1명이야 | chungyak | 9 | 4 | 4299 |
| ▲ | CEO-CEO#3 | 아 무주택 3년이 아니라 4년이야 | chungyak | 10 | 3 | 4324 |
| ▲ | CEO-CEO#4 | 배우자 통장은 없어요 | chungyak | 11 | 1 | 4308 |
| ▲ | CEO-SW2#1 | 마포 래미안 시세 얼마야? | danji_find·recent_trades | 62 | 0 | 5803 |
| ▲ | CEO-SW2#2 | 세금은? | danji_find·acq_tax·calc_card | 31 | 0 | 9670 |
| ▲ | CEO-SW2#3 | 양도세는? | danji_find·rule_info·calc_card | 5 | 2 | 7498 |
| ▲ | CEO-PARCEL2#1 | 전남 장흥군 회진면 회진리 23번지 시세 얼마야? | parcel_info | 48 | 0 | 18831 |
| ▲ | TAX-T7#1 | 부산 수영구 상가 5억에 사서 5년 뒤 6억에 팔면 양도세 얼마야? | transfer_tax | 19 | 10 | 7014 |
| ▲ | MX-L1#1 | 서울 마포구 아파트 전세 시세 알려줘 | market_lookup | 68 | 6 | 5379 |
| ▲ | MX-L1#2 | 84㎡ 기준으로는? | market_lookup | 60 | 1 | 3275 |
| ▲ | MX-L1#3 | 매매는 얼마야? | market_lookup | 65 | 3 | 3705 |
| ▲ | MX-L1#4 | 전세가율은 몇 %야? | market_lookup | 58 | 1 | 3610 |
| ▲ | MX-L1#5 | 그럼 갭투자 하면 얼마 필요해? | market_lookup·calc_card·calc_card | 72 | 5 | 10056 |
| ▲ | MX-L1#6 | 취득세는? | calc_card | 19 | 3 | 4292 |
| ▲ | MX-L1#7 | 2주택이 되면 취득세 달라져? | acq_tax·reg_check·acq_tax | 24 | 6 | 8238 |
| ▲ | MX-L1#8 | 대출은 얼마나 나와? 연봉 8천 | calc_card | 19 | 9 | 5113 |
| ▼ | MX-L1#9 | 아 연봉 1억이야 | loan_limit·reg_check·rule_info | 3 | 7 | 6113 |
| ▲ | MX-L1#10 | 마포 말고 서대문구는? | loan_limit | 12 | 4 | 4653 |
| ▲ | MX-L1#11 | 서대문구 84㎡ 매매 시세 | market_lookup | 61 | 1 | 3605 |
| ▼ | MX-L1#12 | 두 곳 비교해줘 | danji_find·danji_find·market_lookup | 0 | 2 | 8596 |
| = | MX-L1#13 | 학군은 어디가 나아? | danji_find·school_info·danji_find | 0 | 0 | 7223 |
| ▲ | MX-L1#14 | 요즘 거래량은? | trade_volume | 75 | 0 | 3964 |
| ▲ | MX-L1#15 | 앞으로 오를까? | price_trend | 64 | 1 | 4656 |
| ▲ | MX-L1#16 | 청약으로 가는 건 어때? 무주택 7년 부양가족 2명 | cy_notices·cy_nearby·chungyak | 37 | 5 | 8307 |
| ▲ | MX-L1#17 | 서울 청약 예정 단지 있어? | presale_notice·cy_notices·cy_nearby | 40 | 2 | 13247 |
| ▲ | MX-L1#18 | 커트라인은 몇 점이야? | cy_scores | 21 | 8 | 3607 |
| ▲ | MX-L1#19 | 내 가점으로 될까? | chungyak·cy_nearby | 31 | 3 | 5087 |
| ▲ | MX-L1#20 | 결국 뭐가 나을까 정리해줘 | rule_info·chungyak | 8 | 2 | 6884 |
| = | MX-L1#21 | 고마워 |  | 0 | 0 | 1469 |
| ▲ | TAX-T9#1 | 대구 수성구 빌라 2억 사면 취득세? | acq_tax | 22 | 0 | 4927 |
| ▲ | BUY-SANGGYE#1 | 상계동에서 5억원으로 투자하면 좋을 아파트는? | budget_search·danji_find·danji_find | 94 | 7 | 11396 |
| ▲ | BUY-SANGGYE#2 | 현금 5억이야. 대출은 안 쓸래 | budget_search·calc_card·calc_card | 94 | 5 | 8924 |
| ▲ | BUY-BUSAN-JWADONG#1 | 부산 해운대 좌동 4억 투자용 아파트 추천해줘 | budget_search·future_plans·calc_card | 72 | 5 | 26827 |
| ▲ | BUY-BUSAN-JWADONG#2 | 전세 끼고 사면 실제로 얼마 필요해? | budget_search·danji_find·danji_find | 25 | 10 | 8988 |
| ▲ | CY-N10#1 | 청주 청약 예정 있어? | cy_notices·cy_nearby | 39 | 1 | 6237 |
| ▲ | BUY-GWANGMYEONG-GAP#1 | 광명 철산동 6억 갭투자 할만한 곳 | budget_search·danji_find·recent_trades | 78 | 8 | 12201 |
| ▲ | CY-N12#1 | 전주 분양 예정 아파트 있어? | cy_notices·cy_nearby | 31 | 1 | 8758 |
| ▲ | MX-X9#1 | 대전 둔산동 상가 공실률 어때? | comm_market | 7 | 0 | 4639 |
| ▲ | M3-07-villa#1 | 경기 고양시 일산서구 주엽동 빌라 매매 시세 | nonres_rank·nonres_rank | 114 | 7 | 7860 |
| ▲ | M3-05-bld#1 | 경기 성남시 분당구 정자동 꼬마빌딩 시세 얼마 정도야? | nonres_rank·nonres_rank | 50 | 0 | 6573 |
| ▲ | M3-05-bld#2 | 대지 평당가로 알려줘 | nonres_rank | 48 | 0 | 3645 |
| ▲ | M3-07-land#1 | 경기 고양시 일산서구 주엽동 토지 시세 평당 얼마야? | nonres_rank·nonres_rank | 31 | 1 | 8963 |
| ▲ | M3-07-land#2 | 토지 5억 사면 취득세? | calc_card | 8 | 7 | 4296 |
| ▲ | M3-18-land#1 | 대전 유성구 도룡동 토지 시세 평당 얼마야? | nonres_rank·nonres_rank | 36 | 0 | 7618 |
| ▲ | M3-18-land#2 | 토지 9억 사면 취득세? | calc_card | 9 | 6 | 3996 |
| ▲ | M3-19-presale#1 | 대전 서구 둔산동 분양권 거래 있어? 웃돈 얼마야? | presale_deal·trade_volume | 24 | 1 | 7536 |
| = | M3-19-presale#2 | 분양권 팔면 양도세는? | rule_info | 4 | 9 | 5039 |
| ▲ | M3-21-villa#1 | 나성동 빌라 전세 2억 안전해? | market_lookup·region_lease·calc_card | 38 | 1 | 10825 |
| ▲ | M3-21-villa#2 | 전세가율이 몇 %야? | public_stats·region_lease | 23 | 5 | 5035 |
| ▲ | M3-21-presale#1 | 세종 나성동 분양권 거래 있어? 웃돈 얼마야? | presale_deal·area_trades | 65 | 1 | 8395 |
| ▲ | M3-21-presale#2 | 분양권 팔면 양도세는? | rule_info | 4 | 4 | 5098 |
| = | M4-CX1#1 | 부양가족은 1명이야. 내 청약 가점 계산해줘 | chungyak | 0 | 2 | 4348 |
| ▲ | M4-CX1#2 | 무주택 5년, 통장 10년이야 | chungyak | 8 | 7 | 3954 |
| = | M4-CX2#1 | 부모님과는 따로 살아요. 청약 가점은? | chungyak | 3 | 4 | 3998 |
| = | M4-CX3#1 | 다른 대출은 없어요. 부산 상가 5억에 사서 6억에 팔면 양도세 계산해줘 | transfer_tax | 3 | 12 | 5371 |
| ▼ | M4-CX3#2 | 필요경비는 몰라요 | transfer_tax | 0 | 2 | 3275 |
| ▲ | M4-CX4#1 | 강남 아파트 15억 1주택 취득세 대충 얼마야? | calc_card | 18 | 13 | 5740 |
| ▲ | M4-CX4#2 | 아니 지금은 정확하게 계산해줘. 전용 84야 | acq_tax | 22 | 12 | 3953 |
| = | M4-ST1#1 | 서울 토지 소유 통계 알려줘 | public_stats | 1 | 0 | 4243 |
| ▲ | M4-ST2#1 | 강남구 음식점 카페 개업 폐업 추세 어때? | public_stats·region_stats·public_stats | 2 | 1 | 6590 |
| ▲ | M4-ST3#1 | 해운대 상가 공실률 최근 어때? | comm_market | 6 | 1 | 4695 |
| ▲ | M4-ST4#1 | 수원 장안구 상가 임대료 어때? | public_stats·comm_market | 9 | 0 | 6747 |
| ▲ | M4-GAP#1 | 광명 철산동 아파트로 6억 갭투자 할 곳 | budget_search·danji_find·recent_trades | 76 | 11 | 10827 |
| ▲ | M4-GAP#2 | 갭 낮은 순으로 보여줘 | danji_find·budget_search·recent_trades | 61 | 3 | 7141 |
| ▲ | M3-L20-2#1 | 부산 해운대 투자할 곳 찾아 | budget_search·danji_find·danji_find | 54 | 0 | 12654 |
| ▲ | M3-L20-2#2 | 아파트로 | budget_search·danji_find·danji_find·danji_find·danji_find·danji_find·recent_trades·recent_trades·recent_trades·recent_trades·recent_trades | 115 | 0 | 13343 |
| ▲ | M3-L20-2#3 | 4억 이하 | budget_search | 57 | 4 | 6506 |
| ▲ | M3-L20-2#4 | 전세 끼고 사면 얼마 필요해? | budget_search·danji_find·danji_find | 24 | 4 | 9761 |
| ▲ | M3-L20-2#5 | 그중 거래 많은 곳은? | danji_find·danji_find·danji_compare | 10 | 1 | 5458 |
| ▼ | M3-L20-2#6 | 연식은? | danji_find·life_info·public_stats | 0 | 8 | 6519 |
| = | M3-L20-2#7 | 재건축 가능성 있는 곳은? | consult_topic·redev_zone | 0 | 1 | 7227 |
| = | M3-L20-2#8 | 취득세는? | calc_card·rule_info | 1 | 6 | 5760 |
| = | M3-L20-2#9 | 2주택이 돼 | calc_card | 1 | 4 | 4014 |
| = | M3-L20-2#10 | 조정대상지역이야? | rule_info·reg_check | 0 | 1 | 4711 |
| = | M3-L20-2#11 | 보유세는? | calc_card·rule_info | 0 | 1 | 5829 |
| = | M3-L20-2#12 | 양도세 2년 뒤 팔면? | rule_info·consult_topic·taxrule_calc | 1 | 6 | 6957 |
| = | M3-L20-2#13 | 빌라는 어때? | rule_info·calc_card·rule_info | 1 | 3 | 8322 |
| = | M3-L20-2#14 | 빌라 전세가율은? | region_lease·region_lease | 0 | 3 | 5067 |
| ▼ | M3-L20-2#15 | 오피스텔은? | public_stats·region_lease·market_lookup | 0 | 3 | 6203 |
| ▼ | M3-L20-2#16 | 오피스텔 수익률은? | public_stats·region_lease·nonres_rank | 0 | 3 | 6905 |
| = | M3-L20-2#17 | 상가는? | public_stats·comm_market | 0 | 3 | 4444 |
| = | M3-L20-2#18 | 상가 공실률 | comm_market·public_stats | 0 | 1 | 4348 |
| = | M3-L20-2#19 | 결론적으로 뭐가 나아? | public_stats·comm_market | 0 | 0 | 4674 |
| ▲ | M3-L20-2#20 | 정리해줘 | rule_info·public_stats·region_lease·comm_market | 2 | 0 | 6798 |
