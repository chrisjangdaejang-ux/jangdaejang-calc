# 집예보 AI 답 공통 구조와 디자인 경계 (답 계약)

대표 지시 2026-12-22 22:08: 외부 AI는 일반 ChatGPT 수준으로 이해·분석·답변하고, 집예보가 확인한 숫자는 집예보 자료·계산 도구로만 넣는다. 답은 질문 성격에 맞게 구조화하고, 디자인을 바꿔도 수치·통계·계산 결과는 변하지 않게 한다.

## 1. 흐름

```
사용자 질문 → 외부 AI(서버 LLM_SYS) + 집예보 도구(실거래·시세·공시·조례·계산기 …)
           → llm-gateway numGuard(지어낸 집예보 수치·지역 시세 문장 빼기) · leadFirst(핵심 결론 먼저)
           → assistant-hybrid: 말풍선 자료 hy(본문 + 도구 표·계산표·그래프 자료·기준·근거)
           → assets/answer-schema.js build(hy) = 구조 S        ← 데이터(Claude 담당)
           → assets/answer-render.js body(S) = 화면 HTML       ← 디자인(제미나이 담당)
```

## 2. 구조 S (assets/answer-schema.js)

| 칸 | 뜻 | 숫자 출처 |
|---|---|---|
| `type` | 질문 성격 `calc`·`compare`·`trend`·`parcel`·`rule`·`consult` (쓴 도구로 판단) | — |
| `conclusion` | 핵심 결론(첫 문단, 마크다운) | AI 글(숫자 확인 거침) |
| `miss[]` | 놓치기 쉬운 점 | AI 글 |
| `body[]` · `sections[{title, body}]` | 설명 문단 · 같은 내용을 **소제목** 단위로 나눈 것 | AI 글 |
| `cautions[]` | '주의할 점' 소제목 아래 항목 | AI 글 |
| `calc[]` | 계산표 `{title, inputs[], result, rows[], assume[], asOf}` (#440 calcView) | 계산 도구 그대로 |
| `tables[]` | 비교표 `{cap, head[], rows[][], hrefs?, note?, sort_basis, from:'tool'}` | 도구 그대로 |
| `tradeTables[]` | 최근 거래 표 | 공개 실거래 파일 그대로 |
| `charts[]` | 그래프용 자료 `{type:'bar'\|'line', cap, unit, x[], series[{name, values[]}], from:'tool', asOf}` | 도구 값만(지금은 거래량 월별 건수) |
| `kpis[{k, v, s, from:'tool'}]` | 핵심 수치 타일(최대 4) — 지금 화면은 안 그림, 그리면 `numbers()` 에 넣기 | 도구 결과 숫자(hy.nums) |
| `sources[{t, url}]` · `asOf[]` · `assume[]` | 근거 · 기준(실제 날짜) · 가정 | 도구 |
| `ask` | 끝 질문 한 줄 | AI 글 |

- `toPlain(S)`: 글자만 있는 대체 답(구조 화면을 못 그릴 때).
- `numbers(S)`: 화면에 반드시 그대로 나와야 하는 도구 숫자(계산표·비교표·그래프).
- 비교표 `sort_basis`: 표 제목의 '…순'(예: 청약 '최저 가점 낮은 순'). 화면은 행 순서를 바꾸지 않는다.

## 3. 디자인 담당(제미나이)이 고치는 곳과 고치지 않는 곳

| 고쳐도 되는 곳 | 고치지 않는 곳 |
|---|---|
| `assets/answer-render.js` — 배치·순서(구역 단위)·글 모양·`CSS` 문자열·그래프 모양 | `assets/answer-schema.js`(구조) |
| `assistant/index.html` 의 화면 틀(머리줄·입력줄·탭) | `assets/assistant-tools.js`·`asst-*.js`(도구·자료) |
| | `assets/llm-gateway.js`(숫자 확인)·`assets/assistant-hybrid.js` 의 자료 만드는 부분 |
| | `tools/agent-backend.gs`(서버 지시문) |

화면 파일이 지켜야 할 것

1. 구조 안의 숫자·글을 바꾸거나 계산·반올림·새로 만들지 않는다(모든 칸 `e()` 로 그대로). 그래프 막대 길이 계산만 예외.
2. 계산표·비교표·그래프 숫자는 하나도 빠짐없이 화면에 보인다. 접기(`<details>`) 금지(#440 기본 공개).
3. 기준·근거·가정 줄을 지우지 않는다.
4. 화면 파일은 도구·자료·계산 파일을 부르지 않는다(`require`·`fetch` 없음).

`tools/answer-contract-test.js` 가 위 네 가지를 검사한다. 디자인 PR은 이 시험과 `node tools/asst-fix-1222-test.js` 를 통과해야 한다.

## 4. 작업 순서(충돌 막기)

- 구조·도구 변경(Claude)과 화면 변경(제미나이)은 다른 파일이라 동시에 할 수 있다.
- `assistant/index.html` 은 제미나이 #531 이 크게 바꾸는 중 — Claude 는 이 파일에서 스크립트 줄·`?v=` 번호만 고친다.
- 디자인 PR은 ChatGPT 독립 검증 뒤 병합한다.
