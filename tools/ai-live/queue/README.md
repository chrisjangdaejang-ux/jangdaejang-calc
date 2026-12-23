# 실제 AI 시험 질문 대기열 (engine #333)

- ChatGPT 질문 생성기·Claude 가 새 질문을 `*.json`(`{ "v": 1, "about": "...", "items": [{ "id", "domain", "q", "tools", "checks" }] }`, `tools/ai-live/sets/fields-v1.json` 과 같은 꼴)으로 올리면
  매일 03:23 KST 정기 실행(`.github/workflows/ai-live-test.yml` — 실제 AI 시험)이 기존 세트와 함께 순환해 돌립니다(예산 상한·하루 40항목 순환 그대로).
- 바로 돌리려면 실제 AI 시험 수동 실행에서 `set` 칸에 `tools/ai-live/queue` 또는 파일 경로.
- 끄기: 환경 `AI_LIVE_QUEUE=0`.
