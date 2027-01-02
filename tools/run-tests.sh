#!/usr/bin/env bash
# 시험 실행용 가지 전용 — 병합 금지. 늘 종료 1(합격으로 보이지 않게)
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 >/dev/null 2>&1; (cd /tmp/pw && npx playwright install --with-deps chromium >/dev/null 2>&1); export PLAYWRIGHT_PATH=/tmp/pw/node_modules/playwright NL_ECHO=1 NL_PAR=5
case "$1" in
1) git fetch -q --depth 1 origin db16a802fab19661db2338e7095a254d27b4808c && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=ask --sd=all --sec=2050 ;;
2) git fetch -q --depth 1 origin db16a802fab19661db2338e7095a254d27b4808c && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=pages --sec=900; NOW=1 SEC=900 bash verify/E.sh /tmp/E.json 11680 47760 28720 50110 ;;
3) git fetch -q --depth 1 origin f0b4cec95c1baf208d6e900564edd11e2defd4c7 && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/gap-nation.js --sec=2000 ;;
esac; echo "시험 실행용 — 합격 아님"; exit 1
