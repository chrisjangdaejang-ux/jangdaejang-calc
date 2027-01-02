#!/usr/bin/env bash
# 전체 시험(tools/*-test.js)을 나눠 돌리기(대표 12/26 '불필요한 대기 없애' — 한 줄로 20~25분 → 여러 칸 동시에).
# 쓰는 법: tools/run-tests.sh <칸 번호 1..N> <칸 수 N>   (칸 수 1 이면 전체)
# 시험 기준은 그대로(같은 파일·같은 300초 제한). 이름 순서로 번갈아 나눠 모든 시험이 꼭 한 칸에서 돌아요.
set -u
# 시험이 운영 서버(원자료 /tx 포함)를 부르면 보내지 않고 그 시험을 실패시킴(2027-01-02 하루 한도를 시험이 다 쓴 일)
export NODE_OPTIONS="--require $(pwd)/tools/e2e/no-prod.js ${NODE_OPTIONS:-}"
shard=${1:-1}; total=${2:-1}
fails=0; n=0; log=$(mktemp); times=$(mktemp)
i=0
for f in tools/*-test.js; do
  i=$((i+1))
  [ $(( (i-1) % total + 1 )) -eq "$shard" ] || continue
  n=$((n+1)); s=$(date +%s)
  if ! timeout 300 node "$f" </dev/null > "$log" 2>&1; then echo "::error::실패: $f"; tail -5 "$log"; fails=$((fails+1)); fi
  echo "$(( $(date +%s) - s )) $f" >> "$times"
done
echo "칸 $shard/$total: 시험 $n 개 · 실패 $fails 개 · 오래 걸린 시험:"; sort -rn "$times" | head -8
rm -f "$log" "$times"
test "$fails" -eq 0
