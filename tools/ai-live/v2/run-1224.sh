#!/bin/sh
# v2 매트릭스 실행(서버 v212 배포 뒤) — 운영 화면 그대로(기본 BASE), CONC 1~2 권장
#   sh tools/ai-live/v2/run-1224.sh   → results/v2-1224.json · base-1224.json · 비교 compare-1224.md
cd "$(dirname "$0")/../../.." || exit 1
M=tools/ai-live/v2/matrix-1224.json R=tools/ai-live/v2/results
NODE_USE_ENV_PROXY=1 CONC=${CONC:-2} V2=1 node tools/asst-free-live.js $M $R/v2-1224.json
NODE_USE_ENV_PROXY=1 CONC=${CONC:-2} V2=base node tools/asst-free-live.js $M $R/base-1224.json
node tools/ai-live/v2/compare.js $R/v1-1224.json $R/v2-1224.json $R/base-1224.json > $R/compare-1224.md
