#!/bin/bash
# 전국 자동 검증 E 몫: 실제 화면(휴대폰·PC 크기)에서 부동산 상세를 열어, 그 부동산이 맞는지와 화면에 적힌 값이 공개 원자료에서 따로 센 값과 같은지
# 실행: bash verify/E.sh 결과.json [시군구코드 …]      코드를 안 주면 전국 시·군·구
#   NOW=1 지금 공개 중인 사이트를 봄(stage now) · 없으면 이 저장소의 화면(stage fixed)     PART=1/3 여러 칸으로 나눠 돌릴 때
#   PLAYWRIGHT_PATH 브라우저 도구가 있는 곳. 공개 자료를 받기만 함(쓰기·유료 호출 없음)
# 끝 코드: 0 모두 통과 · 1 오류가 있거나 계획을 다 못 돌림 · 2 브라우저가 없음(통과로 세지 않음)
set -uo pipefail
OUT=${1:?결과 파일}; shift || true
HERE=$(cd "$(dirname "$0")/.." && pwd); SD=$(IFS=,; echo "$*"); rm -f "$OUT"
[ -n "${NOW:-}" ] && export NL_BASE=https://chrisjangdaejang-ux.github.io/jangdaejang-calc/
NL_JSON="$OUT" NL_PAR=${NL_PAR:-4} node "$HERE/tools/name-links-screen-test.js" --mode=detail --sd="${SD:-sgg}" --part="${PART:-1/1}" --sec="${SEC:-2100}"; RC=$?
[ -s "$OUT" ] || { echo '결과 파일이 만들어지지 않음(브라우저가 없거나 도구가 멈춤)' >&2; exit 2; }
exit $RC
