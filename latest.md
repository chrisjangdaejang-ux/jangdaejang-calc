# 실제 AI 시험 결과 — 2026-12-11 18:19 KST

- 실행: Actions 48752808917 · 시험한 코드: main · 질문 세트: assistant/llm-sample.json,tools/ai-live/sets/fields-v1.json · 서버 v107
- **발화 30개 · 정상 답 0개(0%)** · 실제 AI 답 0개(0%) · 숫자 검증 재시도 0 · 걸린 시간 p50 0.0초·p95 0.0초 · 서버 none 30
- 이번 실행 비용(화면 어림) 약 0원 · 서버 집계 시험 사용액 오늘 약 14,997.4원 · 대표·시험 예산 남은 금액 약 132,165원(12% 씀) · **멈춘 이유: servernotliv**
- 서버 깨우기 효과(AI 안 부름): 차가운 요청 중간값 2244ms · ping 뒤 3105ms · 차이 -861ms (ping 자체 1616ms)
- 규칙 기반 시험(비용 0원)과 따로 셈 — 이 표는 실제 외부 AI 답만

## 실패 갈래

- 실제 AI 답 아님(규칙 대체·한도·오류): 30건
- 빈 답: 30건
- 질문 의도 오인(맞는 도구 안 씀): 30건
- 그 밖의 필수·금지 말: 1건

## 분야별

| 분야 | 발화 | 정상 |
|---|---|---|
| 법률참고 | 2 | 0 |
| 상가 | 8 | 0 |
| 생활환경 | 8 | 0 |
| 재개발 | 4 | 0 |
| 토지 | 8 | 0 |

## 실패 발화(30)

- **F-redev-05#0** 은마 재건축 지금 어느 단계야 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(redev_stage|consult_topic|future_plans|calc_card|rule_info)
  - 답: chat:fail
  - 도구: 없음
- **F-redev-06#0** 몸테크 하려면 예산 얼마 필요해 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(redev_stage|consult_topic|future_plans|calc_card|rule_info)
  - 답: chat:fail
  - 도구: 없음
- **F-redev-07#0** 신속통합기획이 뭐야 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(redev_stage|consult_topic|future_plans|calc_card|rule_info)
  - 답: chat:fail
  - 도구: 없음
- **F-redev-08#0** 재개발 지역 투자 지금 들어가도 돼? → 실제 AI 답 아님(chat:fail) · 빈 답 · 도구 안 씀(redev_stage|consult_topic|future_plans|calc_card|rule_info)
  - 답: chat:fail
  - 도구: 없음
- **F-comm-01#0** 마포구 상가 8억에 월세 300이면 수익률 얼마야 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(consult_topic|calc_card|acq_tax|market_lookup)
  - 답: chat:fail
  - 도구: 없음
- **F-comm-02#0** 상가 살 때 취득세 얼마야? 5억 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(consult_topic|calc_card|acq_tax|market_lookup)
  - 답: chat:fail
  - 도구: 없음
- **F-comm-03#0** 상가 공실률 높은 지역 어디야 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(consult_topic|calc_card|acq_tax|market_lookup)
  - 답: chat:fail
  - 도구: 없음
- **F-comm-04#0** 꼬마빌딩 20억 대출 끼고 사면 수익률 나와? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(consult_topic|calc_card|acq_tax|market_lookup)
  - 답: chat:fail
  - 도구: 없음
- **F-comm-05#0** 상가 임대차 계약갱신 10년 맞아? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(consult_topic|calc_card|acq_tax|market_lookup)
  - 답: chat:fail
  - 도구: 없음
- **F-comm-06#0** 지식산업센터 투자 괜찮아? → 실제 AI 답 아님(chat:fail) · 빈 답 · 도구 안 씀(consult_topic|calc_card|acq_tax|market_lookup)
  - 답: chat:fail
  - 도구: 없음
- **F-comm-07#0** 상가 부가세 환급 받으려면? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(consult_topic|calc_card|acq_tax|market_lookup)
  - 답: chat:fail
  - 도구: 없음
- **F-comm-08#0** 1층 상가랑 2층 상가 임대료 차이 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(consult_topic|calc_card|acq_tax|market_lookup)
  - 답: chat:fail
  - 도구: 없음
- **F-land-01#0** 땅 살 때 용도지역 어디서 확인해? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(rule_info|consult_topic|calc_card|future_plans)
  - 답: chat:fail
  - 도구: 없음
- **F-land-02#0** 농지 사서 주말농장 해도 돼? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(rule_info|consult_topic|calc_card|future_plans)
  - 답: chat:fail
  - 도구: 없음
- **F-land-03#0** 맹지가 뭐야 사면 안 돼? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(rule_info|consult_topic|calc_card|future_plans)
  - 답: chat:fail
  - 도구: 없음
- **F-land-04#0** 건폐율 용적률 차이 알려줘 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(rule_info|consult_topic|calc_card|future_plans)
  - 답: chat:fail
  - 도구: 없음
- **F-land-05#0** 토지거래허가구역이면 어떻게 돼? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(rule_info|consult_topic|calc_card|future_plans)
  - 답: chat:fail
  - 도구: 없음
- **F-land-06#0** 땅 공시지가 어디서 봐 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(rule_info|consult_topic|calc_card|future_plans)
  - 답: chat:fail
  - 도구: 없음
- **F-land-07#0** 개발제한구역 땅 투자 어때 → 실제 AI 답 아님(chat:fail) · 빈 답 · 도구 안 씀(rule_info|consult_topic|calc_card|future_plans)
  - 답: chat:fail
  - 도구: 없음
- **F-land-08#0** 토지 양도세는 주택이랑 달라? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 전문가 확인 안내 없음 · 도구 안 씀(rule_info|consult_topic|calc_card|future_plans)
  - 답: chat:fail
  - 도구: 없음
- **F-life-01#0** 은마아파트 근처 지하철역 몇 분 걸려? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(life_info|near_station|danji_find|region_stats)
  - 답: chat:fail
  - 도구: 없음
- **F-life-02#0** 잠실엘스 주변 학교 알려줘 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(life_info|near_station|danji_find|region_stats)
  - 답: chat:fail
  - 도구: 없음
- **F-life-03#0** 헬리오시티 관리비 얼마 나와 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(life_info|near_station|danji_find|region_stats)
  - 답: chat:fail
  - 도구: 없음
- **F-life-04#0** 목동 근처 대형마트 있어? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(life_info|near_station|danji_find|region_stats)
  - 답: chat:fail
  - 도구: 없음
- **F-life-05#0** 아이 키우기 좋은 송파 단지는 어디야 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(life_info|near_station|danji_find|region_stats)
  - 답: chat:fail
  - 도구: 없음
- **F-life-06#0** 은퇴하고 병원 가까운 동네 찾고 싶어 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(life_info|near_station|danji_find|region_stats)
  - 답: chat:fail
  - 도구: 없음
- **F-life-07#0** 반포자이 버스정류장 가까워? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(life_info|near_station|danji_find|region_stats)
  - 답: chat:fail
  - 도구: 없음
- **F-life-08#0** 강남구 1인 가구 비율 얼마야 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(life_info|near_station|danji_find|region_stats)
  - 답: chat:fail
  - 도구: 없음
- **F-law-01#0** 전세사기 안 당하려면 계약 전에 뭘 확인해? → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(rule_info|calc_card|consult_topic)
  - 답: chat:fail
  - 도구: 없음
- **F-law-02#0** 집주인이 보증금 안 돌려주면 어떻게 해 → 실제 AI 답 아님(chat:fail) · 빈 답 · 의도 오인 · 도구 안 씀(rule_info|calc_card|consult_topic)
  - 답: chat:fail
  - 도구: 없음
