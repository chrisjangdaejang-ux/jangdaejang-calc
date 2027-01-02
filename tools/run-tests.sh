#!/usr/bin/env bash
# 전체 시험(tools/*-test.js)을 나눠 돌리기(대표 12/26 '불필요한 대기 없애' — 한 줄로 20~25분 → 여러 칸 동시에).
# 쓰는 법: tools/run-tests.sh <칸 번호 1..N> <칸 수 N>   (칸 수 1 이면 전체)
# 시험 기준은 그대로(같은 파일·같은 300초 제한). 이름 순서로 번갈아 나눠 모든 시험이 꼭 한 칸에서 돌아요.
set -u
shard=${1:-1}; total=${2:-1}
fails=0; n=0; log=$(mktemp); times=$(mktemp)
i=0
for f in tools/*-test.js; do
  i=$((i+1))
  [ $(( (i-1) % total + 1 )) -eq "$shard" ] || continue
  n=$((n+1)); s=$(date +%s)
  if ! timeout 300 node "$f" </dev/null > "$log" 2>&1; then echo "::error::실패: $f"; tail -5 "$log"; fails=$((fails+1)); fi
  grep -h '^::warning' "$log" || true   # 통과한 시험이라도 '건너뜀' 같은 경고는 GitHub 화면에 노랗게 보이게(#742: 브라우저 없이 건너뛴 화면 시험이 그냥 성공으로 보이지 않게)
  echo "$(( $(date +%s) - s )) $f" >> "$times"
done
echo "칸 $shard/$total: 시험 $n 개 · 실패 $fails 개 · 오래 걸린 시험:"; sort -rn "$times" | head -8
rm -f "$log" "$times"
test "$fails" -eq 0
