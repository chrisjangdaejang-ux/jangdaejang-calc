#!/bin/bash
# 전국 자동 검증 D 몫: 시세(실거래·추정 구분)·전월세·갭·전세가율·수익률이 정답과 같고 화면마다 같은지
# 실행: bash verify/D.sh 결과.json [시군구코드 …]        코드를 안 주면 전국
#   CALC_DIR   고친 화면 코드 폴더(기본: 이 파일이 있는 저장소)     NOW_DIR  지금 공개 중인 화면 코드(main) 폴더 — 주면 stage now 도 냄
#   ENGINE_DIR 고친 엔진 폴더 — 주면 오피스텔·빌라·단독을 고친 칸으로 견줌(stage fixed), 없으면 그 줄은 확인 못 함
#   D_FULL=1   엔진 만들기 단계(apt_recent → pmap)를 끝까지 돌려 파일로 나온 값을 견줌(작은 지역용, ENGINE_DIR 필요)
# 받는 것: 공개 자료와 공개 거래 파일(GET)만. 쓰기·유료 호출 없음. 끝 코드: 0 모두 통과 · 1 오류 있음 · 3 오류는 없지만 확인 못 한 것 있음 · 2 도구가 멈췄거나 기대 목록에서 안 본 것이 있음
set -euo pipefail
OUT=${1:?결과 파일}; shift || true; CODES="$*"
HERE=$(cd "$(dirname "$0")" && pwd); export CALC_DIR=${CALC_DIR:-$(dirname "$HERE")} NOW_DIR=${NOW_DIR:-} ENGINE_DIR=${ENGINE_DIR:-}
T=${D_KEEP:-$(mktemp -d)}; mkdir -p "$T"; [ -n "${D_KEEP:-}" ] || trap 'rm -rf "$T"' EXIT
python3 "$HERE/d_answer.py" "$T" "$@" || { echo '정답 만들기가 멈춤' >&2; exit 2; }
if [ -n "$ENGINE_DIR" ] && [ -n "${D_FULL:-}" ]; then python3 "$HERE/d_full.py" "$T" || { echo '엔진 만들기가 멈춤' >&2; exit 2; }
elif [ -n "$ENGINE_DIR" ]; then python3 "$HERE/d_cells.py" "$T" || { echo '고친 칸 만들기가 멈춤' >&2; exit 2; }; fi
# 끝 코드 합치기: 도구 실패·안 봄(2) > 오류(1) > 확인 못 함(3) > 모두 통과(0)
worst() { for c in 2 1 3; do for x in "$@"; do [ "$x" -eq $c ] && { echo $c; return; }; done; done; for x in "$@"; do [ "$x" -eq 0 ] || { echo 2; return; }; done; echo 0; }
set +e; node "$HERE/d_check.js" "$T" "$OUT"; A=$?
D_CODES=${CODES:-} python3 "$HERE/d_scope.py" "$T" "$OUT"; B=$?      # 기대 목록을 따로 세어 '안 봄'이 있으면 합격 아님
C=0; if [ -n "${D_FULL:-}" ]; then python3 "$HERE/d_sum.py" "$T"; C=$?; fi
exit $(worst $A $B $C)
