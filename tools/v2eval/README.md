# v2 전국 실데이터 자동 평가 묶음 (대표 12/26 14:27 — 질문 가로채기 제거·답변 구조 일원화 검증)

v2(외부 AI가 집예보 도구만 부르는 한 경로)를 **운영 서버**에서 `?v2=1`로 켜고, 전국 17개 시·도 × 8개 유형 × 8개 의도 질문을 실제로 묻고,
같은 질문의 정답을 **화면과 같은 공용 함수**(`assets/assistant-tools.js` run — 내부에서 price-sheet bandRecent·jrCalc, check-core, trade-list, tax-engine, volume-core 를 씀)로
**실제 공개 자료**(jangdaejang-data)에서 계산해 자동으로 맞춰 봅니다. 모의 응답은 쓰지 않아요.

ChatGPT·Claude 가 같은 묶음으로 **따로 채점**할 수 있게, 파일·순서·판정 규칙을 모두 여기 적었어요.

## 파일
| 파일 | 하는 일 |
|---|---|
| `gen.py` | 질문 묶음 `cases.json` 만들기 — 1턴 68개(시·도마다 4개, 유형·의도 돌려 가며) + 3~4턴 연속 대화 17개 + 대표님이 찾은 질문 4개(광주 2억 오피스텔 '이옥', 은마 전세, '오 억' 대전 투자, 양평 양도세). 금액은 숫자·음성 꼴('오 억'·'이옥'·'삼억 오천')을 섞음 |
| `env.js` | node 에서 공개 자료를 읽는 자료 창구(E) — 통계 화면(`assets/stats-env.js`)과 같은 경로 + 세금·대출·청약 엔진 + 거래량(volume-core) |
| `truth.js` | 정답 계산 → `truth.json` (질문마다 정답 도구 호출과 결과 원문) |
| `run.py` | 운영 `/assistant/?v2=1` 에 Playwright(휴대폰 412px, 비회원, 대화마다 새 창)로 묻기 → 답 글·화면 trace(`JDJ_LAST_TRACE`: 도구·비용)·서버 요청 본문(도구 결과 포함, `mode:"v2"` 여부) 저장 |
| `judge.py` | 자동 판정 → 표(유형별·시·도별·항목별) + 실패 사례 목록 |

## 돌리는 순서 (저장소 맨 위에서)
```
cd tools/v2eval
python3 gen.py                       # cases.json (89개 대화 · 142턴)
node truth.js                        # truth.json (정답 — 공개 자료를 받아 계산, 몇 분)
python3 run.py cases.json round.json 4   # 운영 서버에 묻기(동시 4창) — 회차당 200턴 안쪽 · V2=0 을 앞에 붙이면 v1 비교
V1=1 python3 judge.py v1round.json jv1.json  # v1 판정(규칙 개입 항목 빼고)
python3 judge.py round.json judge.json   # 판정 표
```
필요: node 20+, python3, `pip install playwright && playwright install chromium`.

## 판정 항목(턴마다, 모두 통과해야 '통과')
1. **숫자 일치** — 정답이 있는 턴: 답의 금액·%·원 단위 값 중 하나 이상이 정답 결과의 값과 같음(반올림 1.1% 안). AI 가 되물은 턴(정보가 모자라 묻기만 함)은 빼고 따로 셈.
2. **조건 유지** — 물은 지역 이름이 답에 있음(첫 턴), 물은 종류 단어(아파트·오피스텔·상가…)가 있음, 'N억 이하'를 질문 금액과 다르게 바꾸지 않음, 대표 질문 금지어(경기 광주·12억 등)가 되묻기 아닌 답에 없음.
3. **자기모순 없음** — 같은 기간('최근 3개월')의 가운데값이 두 가지로 나오지 않음, 전세가율이 두 값으로 나오지 않음.
4. **구 규칙 개입 0건** — 그 턴에 `mode:"v2"` 서버 요청이 한 번 이상 있음. 없으면 '화면 규칙'(요청 자체가 없음) 또는 '예전 경로'(v1 요청)로 적음.
5. **근거 있는 숫자** — 답의 금액(100만 원 이상)이 그 턴까지의 도구 결과(서버 요청 본문)·질문·정답 값 어디에도 없으면 실패.
6. **기준일** — 시세·전월세·가격 판단 턴: 답의 날짜에 정답 자료의 가장 최근 계약일이 있음.
7. **도구 실패 회피 없음** — 도구가 ok:false 인데 금액 없이 '알 수 없어요·찾지 못했어요'로 끝난 답이면 실패(되묻기는 제외).
8. **3.3㎡당 표기** — '평당' 또는 3.3 없는 '㎡당'이 없음('(㎡당 ○원, 공식 기준)' 괄호는 허용).

## 비용
회차마다 `judge.py` 첫 줄에 합계(원)를 적어요(화면 trace 의 won 합). 1턴 평균 약 2~3원.

## 알려진 한계(판정이 사람 판단과 다를 수 있는 곳)
- 정답 도구와 AI 가 고른 도구의 범위가 다르면(예: 시·도 전체 vs 구) 숫자 일치가 실패로 나올 수 있어요 — 실패 목록에서 사람이 한 번 더 봐요.
- 자기모순은 기간·전세가율 두 가지만 자동으로 봐요.

## 판정기 2판(judge2.py — 12/26 ChatGPT #612 8086703422 지적 반영)
- **경로**: 턴마다 v2 요청이 있고 예전(v1) 요청이 0건이어야 통과(섞이면 실패).
- **지역 유지**: 모든 턴에서 질문에 나온 마지막 시·군·구(앞 턴에서 좁힌 지역 포함)가 답에 있어야(단지 질문은 단지·동 이름도 인정). 반례 고정: r3 3턴에 법동·센트럴자이1단지·판암동이 나오면 실패.
- **핵심 숫자 모두**: 정답 도구별 핵심 숫자(단지 시세 = 최근 3개월 가운데값+건수, 전세 = 전세 시세, 전세가율, 기간별 표 = 그 기간의 가운데값·건수, 세금·대출 = 합계·한도, 가점 = 최저·최고)를 모두 맞춰야.
- **근거 집합**: 그 턴과 앞 턴의 도구 결과(function_call_output 원문)와 질문 숫자만. 대화 기록·화면이 붙이는 표·카드는 빼고, 합·차는 이번 턴 도구 값 두 개의 차(예: 매매−전세)만 인정.
- **금액 역할**: 'N억 이하' 조건 검사에서 대출·한도·보증금·전세·월세·세금 문맥의 금액은 뺌(s072 대출 한도 7억 거짓 실패 해결).
- **음성 금액**: '이옥'·'오 억' 같은 금액이 답에 반영됐는지, 이름으로 읽거나 다시 묻지 않았는지(s001).
- **앞 목록 문맥**: '그중·거기·첫 번째·제일 싼' 질문은 답에 나온 단지 이름이 앞 답 목록 안에 있어야.
- **화면 대조**(SCR): 단지 질문은 운영 내 집 화면(mine/)의 '최근 시세'·'최근 3개월 거래'와, 가격 판단은 매물 가격 확인(check/)의 '비교 기준'·'약 N% 높/낮'과 맞춰 봄(screens.py).
- **AI 글만**: 화면이 답 아래 자동으로 붙이는 표·카드는 '근거·모순' 검사에서 빼고 AI가 쓴 글만 봐요.
- **사람 판정**: 애매한 실패는 사람이 읽고 human_r2v2.json 에 정답/오답/보류를 적고 실패 표의 '사람 판정' 칸에 보여 줘요.

## 원문(재현용) — raw/
- round1all·v1round1·r2_v2·r2_v1 .json.gz: 턴마다 답 원문(화면 글 전체), 서버 요청 본문(도구 호출 인자·도구 결과 원문 포함, mode), 화면 trace(도구·비용).
- truth_r2.json.gz: 정답 도구 호출과 결과 원문. scr_r2.json.gz: 내 집·매물 가격 확인 화면 원문.
- 3회차부터 run.py 가 서버 응답 원문(resps)과 시작 시각·main SHA·Pages SHA(.meta.json)·대화별 끝난 시각도 저장해요.

## 실행 예(2회차)
```
CASES=cases_r2.json TRUTH=truth_r2.json node truth2.js
python3 screens.py scr_r2.json p
V2=1 python3 run.py cases_r2.json r2_v2.json 4 ; V2=0 python3 run.py cases_r2.json r2_v1.json 4
CASES=cases_r2.json TRUTH=truth_r2.json SCR=scr_r2.json python3 judge2.py r2_v2.json j2v2.json
CASES=cases_r2.json TRUTH=truth_r2.json SCR=scr_r2.json V1=1 python3 judge2.py r2_v1.json j2v1.json
HUMAN=human_r2v2.json TRUTH=truth_r2.json python3 report.py j2v2.json round2-v2-fails.md "제목"
```

## 3회차 묶음(12/27 03:05 KST 시작 예정)
- `python3 gen3.py` → cases_r3.json = 2회차 301턴 + ChatGPT QX-1226(#612 06:07Z) A 187턴(17개 시·도 × T1~T11) + B 85턴(17대화 × 5턴) = **573턴**.
- 정답 바꿈(메인 결정 12/26): 상가·통건물 시세 = 거래 목록 **최근 3개월 가운데값(3개월 5건 미만이면 최근 1년)** · 상가 '적당해' = 매물 가격 확인과 같은 **price_check(comm)** 의 비교 기준(3.3㎡당 또는 총액)과 차이 %.
- QX 는 ChatGPT 가 기대값을 따로 확정하기 전이라 숫자 정답 없이 경로·지역(읍·면·동 이름)·조건(가장 최근 질문 금액)·근거·모순·3.3㎡당·음성·앞 목록 문맥으로만 판정해요.
- 정답: raw/truth_r3.json.gz 를 풀어 truth_r3.json 으로.

```
cd tools/v2eval && gunzip -kf raw/truth_r3.json.gz && mv raw/truth_r3.json .   # 또는 CASES=cases_r3.json TRUTH=truth_r3.json node truth2.js
python3 screens.py scr_r3.json p                               # 내 집·매물 가격 확인 화면 원문(단지 17곳)
V2=1 python3 run.py cases_r3.json r3_v2.json 5 &               # 운영 ?v2=1 (meta·서버 응답·시각 저장)
V2=0 python3 run.py cases_r3.json r3_v1.json 5 &               # 같은 묶음 v1
CASES=cases_r3.json TRUTH=truth_r3.json SCR=scr_r3.json python3 judge2.py r3_v2.json j3v2.json
CASES=cases_r3.json TRUTH=truth_r3.json SCR=scr_r3.json V1=1 python3 judge2.py r3_v1.json j3v1.json
```

## 꼭 다시 볼 대화만 빠르게(집중 묶음 — 약 25턴, 5분 안쪽)
`focus_ids.txt` = d01·d06·d08·d13·d14·c4·m02·r2·r4·s061·l151 (2회차 확정 오답·원인 확인 중).
```
V2=1 python3 run.py cases_r3.json focus_v2.json 4 "$(cat focus_ids.txt)"
CASES=cases_r3.json TRUTH=truth_r3.json SCR=scr_r3.json python3 judge2.py focus_v2.json jfocus.json
```

## 대화 품질 판정(대표 12/26 21:21 KST — "대화는 ChatGPT처럼, 숫자는 집예보") — `dq.py`
예시: 대표가 준 ChatGPT 꼬마빌딩 답(기준 5가지 제안 → "별도 기준이 없다면 20억~100억으로" 기본값을 밝히고 바로 진행 → 표 → 상위 3곳 심층 → 나머지 장점·주의 → 목적별 우선 검토 → 한계·실사 안내).
`judge2.py` 가 턴마다 아래 8항목을 매겨 `dq`(항목·이유·점수 0~100·통과)로 저장하고, 끝에 **[대화 품질]** 줄로 따로 보여 줘요. 기존 8항목 통과율(2회차와 비교되는 값)과 섞지 않고, `DQ_GATE=1` 을 붙이면 통과 조건에 넣어요.

| 항목 | 보는 것 | 해당하는 턴 |
|---|---|---|
| DQ1 기준 | 기준을 제안하거나(되묻기면 고를 거리 2개 이상) 정한 기본값을 밝히고 바로 진행 · 사용자가 기준을 줬으면 그 기준을 받아 진행 | 열린 질문(순위·추천·어디·투자 괜찮을까·갭투자) |
| DQ2 항목마다 이유 | 후보 2곳 이상을 글에서 이유(입지·역·가격 차이·연식·수익률 …)와 함께 말함 — 표만 붙이고 끝내지 않음 | 목록 답 |
| DQ3 핵심·상위 심층 | 첫머리에 결론 숫자 · 목록 답이면 상위 후보 한 곳 이상을 숫자 두 개 이상으로 깊게 설명 | 숫자 답 |
| DQ4 목적·상황별 | 실거주/투자/수익형/예산·대출 조건 등 두 갈래 이상으로 정리(사용자가 목적을 이미 말했으면 한 갈래) | 열린 질문 |
| DQ5 한계·확인할 점 | 과거 신고·호가 차이·은행 심사·서류(등기·건축물대장·토지이용계획)·가정 조건 | 숫자 답 |
| DQ6 이어 묻기 | 글 끝 다음 질문 제안 또는 이어 묻기 단추(data-qv) — 되묻기 턴은 그 자체로 통과 | 모든 턴 |
| DQ7 주제 바로가기 | 답 끝 화면 바로가기가 있고 주제와 맞음(양도세→tax/#cgt, 취득세→tax/#acq, 청약→chungyak/, 매물 판단→check/, 전월세→jeonse/, 상가·건물→map/?kd=bld·check/?t=comm, 토지→kd=land, 대출→loan/, 시세→mine/·map/) | 모든 턴 |
| DQ8 숫자=도구 원문 | 기존 '근거있는숫자' 그대로(그 턴·앞 턴 도구 결과 원문과 질문 숫자만 근거) | 모든 턴 |

- 3회차부터 `run.py` 가 답 줄의 링크(이름·주소)와 단추(이름·data-qv)도 저장해요(DQ6·DQ7). 예전 원문은 글자로 어림해요.
- 규칙 판정이라 사람 판단과 다를 수 있어요 — 보고에는 사람이 읽고 확인한 표본을 같이 붙여요.

## ChatGPT 나란히 비교 세트 — `gen_cmp.py` → `cases_cmp.json`(26대화 28턴), `cmp.py`
전국 17개 시·도 × 모든 유형: 꼬마빌딩 순위(대표 예시 질문 그대로 2턴)·꼬마빌딩 추천·아파트 추천(예산 있음/없음→다음 턴 기준)·시세·전세·전세가율·오피스텔 월세·상가 투자·상가 순위·토지 추천·토지 시세·취득세·양도세·대출·청약 가점·청약 일정·빌라 투자·단독·공장·갭투자·분양권·매물 판단·시장 판단.

```
cd tools/v2eval && python3 gen_cmp.py
V2=1 python3 run.py cases_cmp.json cmp_v2.json 4
echo '{}' > t0.json; CASES=cases_cmp.json TRUTH=t0.json python3 judge2.py cmp_v2.json jcmp.json
python3 cmp.py jcmp.json cmp-report.md          # #612 댓글의 ChatGPT 답을 자동으로 읽어 나란히
```

### ChatGPT 가 #612 에 자기 답을 붙이는 법(코드 수정 없음 — 댓글만)
1. **일반 ChatGPT 새 대화**(집예보 자료·저장소 없이, 웹 검색 켬)에서 `cases_cmp.json` 의 `qs` 를 대화마다 차례대로 그대로 묻기 — 2턴 대화(g01·g05)는 같은 대화에서 이어서.
2. 답 원문을 #612 댓글에 턴마다 아래 칸으로 붙이기(여러 턴을 한 댓글에 넣어도 됨, 같은 칸을 다시 붙이면 나중 것이 이김):
```
[GPT-CMP g01-1]
(1턴 답 원문 그대로 — 표는 글자 그대로, 출처 표시는 있어도 됨)
[/GPT-CMP]
[GPT-CMP g01-2]
(2턴 답 원문)
[/GPT-CMP]
```
3. `cmp.py` 가 댓글을 읽어 `cmp-report.md` 에 표(두 답의 대화 품질 점수·항목, 집예보가 더 부족한 항목)와 답 원문 나란히 칸을 만들어요. ChatGPT 답의 숫자는 웹에서 모은 값이라 DQ7·DQ8 은 '해당 없음'이에요 — 비교 목표는 **ChatGPT 수준의 대화 짜임 + 집예보 공개 자료 숫자**.
