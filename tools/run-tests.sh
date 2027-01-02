#!/usr/bin/env bash
# 시험 실행용 가지 전용 — 병합 금지. 늘 종료 1(합격으로 보이지 않게)
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 >/dev/null 2>&1; (cd /tmp/pw && npx playwright install --with-deps chromium >/dev/null 2>&1); export PLAYWRIGHT_PATH=/tmp/pw/node_modules/playwright NL_ECHO=1 NL_PAR=5
case "$1" in
1) git fetch -q --depth 1 origin 6608bdacf349297ce965226b62898394c0d7f06b && git checkout -q -f FETCH_HEAD && [ "$(git rev-parse HEAD)" = 6608bdacf349297ce965226b62898394c0d7f06b ] || { echo 판이_다름_시험하지_않음; exit 1; }; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=pages --part=1/2 --sec=1500 ;;
2) git fetch -q --depth 1 origin 6608bdacf349297ce965226b62898394c0d7f06b && git checkout -q -f FETCH_HEAD && [ "$(git rev-parse HEAD)" = 6608bdacf349297ce965226b62898394c0d7f06b ] || { echo 판이_다름_시험하지_않음; exit 1; }; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=pages --part=2/2 --sec=1500 ;;
3) git fetch -q --depth 1 origin 6608bdacf349297ce965226b62898394c0d7f06b && git checkout -q -f FETCH_HEAD && [ "$(git rev-parse HEAD)" = 6608bdacf349297ce965226b62898394c0d7f06b ] || { echo 판이_다름_시험하지_않음; exit 1; }; echo "판 $(git rev-parse HEAD)"; node tools/gap-nation.js --only=11680,28177,36110,47760,28720,50110,26350,41210 --sec=900 ;;
esac; echo "시험 실행용 — 합격 아님"; exit 1
