#!/usr/bin/env bash
# 시험 실행용 가지 전용 — 병합 금지. 늘 종료 1(합격으로 보이지 않게)
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 >/dev/null 2>&1; (cd /tmp/pw && npx playwright install --with-deps chromium >/dev/null 2>&1); export PLAYWRIGHT_PATH=/tmp/pw/node_modules/playwright NL_ECHO=1 NL_PAR=5
case "$1" in
1) git fetch -q --depth 1 origin 7e2062185e832e117ef0777c8e0f05ddc5894954 && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=detail --sd=sgg --dev=alt --part=1/3 --sec=2150 ;;
2) git fetch -q --depth 1 origin 7e2062185e832e117ef0777c8e0f05ddc5894954 && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=detail --sd=sgg --dev=alt --part=2/3 --sec=2150 ;;
3) git fetch -q --depth 1 origin 7e2062185e832e117ef0777c8e0f05ddc5894954 && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=detail --sd=sgg --dev=alt --part=3/3 --sec=2150 ;;
esac; echo "시험 실행용 — 합격 아님"; exit 1
