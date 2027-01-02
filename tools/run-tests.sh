#!/usr/bin/env bash
# 시험 실행용 가지 전용 — 병합 금지. 늘 종료 1(합격으로 보이지 않게)
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 >/dev/null 2>&1; (cd /tmp/pw && npx playwright install --with-deps chromium >/dev/null 2>&1); export PLAYWRIGHT_PATH=/tmp/pw/node_modules/playwright NL_ECHO=1 NL_PAR=5
case "$1" in
1) git fetch -q --depth 1 origin 66e2d9324caffcc38d53a1eb30456282caf6eec8 && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=ask --sd=all --part=2/2 --sec=1100; NOW=1 SEC=900 bash verify/E.sh /tmp/E2.json 11680 47760 28720 50110 ;;
2) git fetch -q --depth 1 origin c5ce07ace1781ccf968978ee1b92064220d0d94f && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=ask --sd=sgg --dev=alt --part=1/6 --sec=2150 ;;
3) git fetch -q --depth 1 origin c5ce07ace1781ccf968978ee1b92064220d0d94f && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=ask --sd=sgg --dev=alt --part=2/6 --sec=2150 ;;
esac; echo "시험 실행용 — 합격 아님"; exit 1
