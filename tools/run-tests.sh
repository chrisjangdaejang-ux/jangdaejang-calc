#!/usr/bin/env bash
# 시험 실행용 가지 전용 — 병합 금지. 늘 종료 1(합격으로 보이지 않게)
npm install --prefix /tmp/pw --no-save --no-audit --no-fund playwright@1.63.0 >/dev/null 2>&1; (cd /tmp/pw && npx playwright install --with-deps chromium >/dev/null 2>&1); export PLAYWRIGHT_PATH=/tmp/pw/node_modules/playwright NL_ECHO=1 NL_PAR=5
case "$1" in
1) git fetch -q --depth 1 origin 5f6ac589af188a665686ad15202d7fb752ea1476 && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=ask --sd=all --sec=1300; node tools/name-links-screen-test.js --mode=pages --sec=700 ;;
2) git fetch -q --depth 1 origin 5ce293f0f1b11c1d098ade9d37487171c8a5d179 && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=detail --sd=sgg --dev=alt --part=1/2 --sec=2150 ;;
3) git fetch -q --depth 1 origin 5ce293f0f1b11c1d098ade9d37487171c8a5d179 && git checkout -q -f FETCH_HEAD; echo "판 $(git rev-parse HEAD)"; node tools/name-links-screen-test.js --mode=detail --sd=sgg --dev=alt --part=2/2 --sec=2150 ;;
esac; echo "시험 실행용 — 합격 아님"; exit 1
