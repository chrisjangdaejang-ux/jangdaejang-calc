#!/usr/bin/env bash
# 시험 실행용 가지 전용 — 병합 금지. 늘 종료 1(합격으로 보이지 않게)
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 >/dev/null 2>&1; (cd /tmp/pw && npx playwright install --with-deps chromium >/dev/null 2>&1); export PLAYWRIGHT_PATH=/tmp/pw/node_modules/playwright NL_ECHO=1 NL_PAR=5
case "$1" in
1) git fetch -q --depth 1 origin f7cdf10e2097e1a28c2b7819180d913598790feb && git checkout -q -f FETCH_HEAD && [ "$(git rev-parse HEAD)" = f7cdf10e2097e1a28c2b7819180d913598790feb ] || { echo 판이_다름_시험하지_않음; exit 1; }; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=pages --sec=1900 ;;
2) git fetch -q --depth 1 origin f7cdf10e2097e1a28c2b7819180d913598790feb && git checkout -q -f FETCH_HEAD && [ "$(git rev-parse HEAD)" = f7cdf10e2097e1a28c2b7819180d913598790feb ] || { echo 판이_다름_시험하지_않음; exit 1; }; echo "판 $(git rev-parse HEAD)"; SEC=1000 bash verify/E.sh /tmp/E.json 11680 47760 28720 50110 ;;
3) git fetch -q --depth 1 origin f7cdf10e2097e1a28c2b7819180d913598790feb && git checkout -q -f FETCH_HEAD && [ "$(git rev-parse HEAD)" = f7cdf10e2097e1a28c2b7819180d913598790feb ] || { echo 판이_다름_시험하지_않음; exit 1; }; echo "판 $(git rev-parse HEAD)"; node tools/gap-budget-nation.js --only=11680,11710,26350,28177,36110,41135,43111,47190,48121,50130,51150,52111,12210,27260,30200 --sec=1500 ;;
esac; echo "시험 실행용 — 합격 아님"; exit 1
