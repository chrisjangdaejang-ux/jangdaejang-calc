# 상식 시험(tools/sanity)

대표 지시(2026-12-18 22:10): "테스트를 정말 다양하게 해야 한다. 내가 질문할 때마다 중대 오류를 찾는데, 그렇게 많은 테스트를 하면 내가 쓸 때는 오류가 안 나와야 하지 않나."

지금까지의 시험은 도구가 돌았는지, 글 형식이 맞는지만 봤습니다. 그래서 아래 같은 부동산 상식 오류를 못 잡았습니다.
- 성수동1가 대지 618㎡ 건물이 1,000만 원
- 대지 10.3㎡ 구분상가 한 칸을 "건물"로 셈

이 폴더는 답에 나온 숫자를 같은 지역 자료와 견줘 **말이 되는지**를 판정합니다.

| 파일 | 하는 일 |
|---|---|
| `grade.js` | 판정기 `gradeRows`, `gradeText`, `gradeFollow`. 판정 결과는 `{code, sev, why, row}` 모양이라 기계가 읽을 수 있음 |
| `gen.js` | 질문 만들기. 종류 8가지 × 17개 시·도 × 기간 4가지 × 말투 11가지 × 이어 묻기 6가지로, 밤 전체 시험은 1만 6천여 개. 대표가 실제로 찾은 오류 질문(seed)도 전국 변형으로 늘림 |
| `sweep.js` | 질문 → 화면과 같은 자료 도구(`asst-nonres.js` rank, 종류 읽기, 답 글 `md()`) → 판정 |
| `baseline.json` | 고정 자료로 돌렸을 때 오류 묶음별 수(기준선) |

## 판정 규칙(오류 묶음 code)

| code | 뜻 |
|---|---|
| `price_outlier_low` / `price_outlier_high` | ㎡당 값이 같은 시·군·구, 같은 종류 중간값의 0.1배 미만이거나 10배 초과. 지분 거래·특수관계·잘못된 신고·면적 단위 오류 의심 |
| `unit_as_building` | "건물(통건물)" 결과인데 대지 33㎡ 미만, 건물 25㎡ 미만, 또는 대지/건물 0.06 미만. 구분상가 한 칸 모양 |
| `period_mismatch` | "올해", "최근 3개월", "작년"을 물었는데 그 기간 밖 계약 |
| `region_mismatch` | 물어본 지역 밖 |
| `order_broken` | 낮은 순, 높은 순 순서가 뒤집힘 |
| `mask_eaten_by_md` | 가린 지번 `6**`의 별표가 화면 글 그리기(`md()`)에서 굵은 글씨 표시로 먹혀 사라짐 |
| `mask_backslash` | 가린 지번에 역슬래시(`6\*\*`)가 보임 |
| `won_units` / `pyeong_mismatch` | 억/만 원 단위가 어긋남 / 평↔㎡가 맞지 않음. 전용→공급 배율은 통과 |
| `follow_*` | "그다음은?"에서 종류·기준이 바뀌거나, 앞 결과를 반복하거나, 순서가 이어지지 않음 |
| `route_kind` | 질문 종류 읽기가 틀림(예: "대지 평당" → 아파트 순위) |

## 돌리기

- **CI(빠름, 고정 자료):** `node tools/sanity-sweep-test.js`
  - 오류 묶음 수가 기준선보다 늘면 실패합니다. 새 오류나 재발을 막기 위한 것입니다.
  - 고쳐서 수가 줄면 `SANITY_UPDATE=1 node tools/sanity-sweep-test.js`로 기준선을 낮춥니다.
  - 대표 질문이 0건이어야 통과하게 하려면 `SANITY_STRICT=1`을 씁니다.
- **밤 전체 시험(운영 자료):**
  ```
  git clone --filter=blob:none --no-checkout --depth 1 -b gh-pages https://github.com/chrisjangdaejang-ux/jangdaejang-data /tmp/jdata && git -C /tmp/jdata fetch --depth 1 origin gh-pages
  SANITY_FULL=1 JD_GIT=/tmp/jdata node tools/sanity-sweep-test.js   # → /tmp/sanity-full.json
  JD_GIT=/tmp/jdata node tools/sanity/sweep.js --n 2000 --json out.json   # 표본
  ```
- **실제 AI 시험(유료, 매일 12:47 예약 작업):**
  - `tools/ai-live/grade.js`가 모든 실제 AI 답에 `gradeText`를 적용합니다. 실패 갈래는 `sense`이고 "상식:"으로 시작합니다.
  - 극값·이어 묻기 세트는 `tools/ai-live/sets/sanity-extremes-v1.json`입니다(대화 31개).
  - 예약 작업은 `ai-live-test.yml`을 실행할 때 `inputs[set]=tools/ai-live/sets/sanity-extremes-v1.json`을 넣으면 됩니다.
  - 워크플로 파일은 바꾸지 않았습니다(보호 영역).
