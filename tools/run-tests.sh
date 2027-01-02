#!/usr/bin/env bash
# 전체 시험(tools/*-test.js)을 나눠 돌리기(대표 12/26 '불필요한 대기 없애' — 한 줄로 20~25분 → 여러 칸 동시에).
# 쓰는 법: tools/run-tests.sh <칸 번호 1..N> <칸 수 N>   (칸 수 1 이면 전체)
# 시험 기준은 그대로(같은 파일·같은 300초 제한). 이름 순서로 번갈아 나눠 모든 시험이 꼭 한 칸에서 돌아요.
# 1/2 '확인 못 함'을 통과로 세지 않기: 시험마다 tools/verdict.js 를 먼저 불러, 자료를 못 받거나 브라우저가 없으면 끝 코드 3.
#   · 끝 코드 3 은 한 번 더 돌려 보고, 그래도 3 이면 빨간불.
#   · tools/verdict-known.txt 에 까닭과 함께 적힌 시험·종류만 빨간불 대신 '확인 못 함(알고 있음)'으로 크게 적어요. 통과 수에는 안 들어가요.
#   · JDJ_STRICT=1 이면 적힌 것도 빨간불(브라우저까지 갖춘 곳에서 쓰는 말).
set -u
shard=${1:-1}; total=${2:-1}; here=$(cd "$(dirname "$0")" && pwd)
pass=0; fails=0; unk=0; known=0; na=0; n=0; log=$(mktemp); times=$(mktemp); rec=$(mktemp); miss=$(mktemp)
run() { : > "$rec"; JDJ_VERDICT=$rec timeout 300 node -r "$here/verdict.js" "$1" </dev/null > "$log" 2>&1; }
i=0
for f in tools/*-test.js; do
  i=$((i+1))
  [ $(( (i-1) % total + 1 )) -eq "$shard" ] || continue
  n=$((n+1)); s=$(date +%s)
  run "$f"; c=$?
  if [ $c -eq 3 ]; then
    k=$(node "$here/verdict-known.js" "$rec" "$f")
    [ "$k" = known ] || { run "$f"; c=$?; [ $c -ne 3 ] || k=$(node "$here/verdict-known.js" "$rec" "$f"); }
  fi
  if [ $c -eq 0 ]; then pass=$((pass+1))
  elif [ $c -eq 3 ] && [ "$k" = known ] && [ "${JDJ_STRICT:-}" != 1 ]; then known=$((known+1)); { echo "· $f"; grep '확인 못 함(' "$log" | head -3; } >> "$miss"
  elif [ $c -eq 3 ]; then unk=$((unk+1)); echo "::error::확인 못 함: $f"; grep '확인 못 함(' "$log" | head -5
  else echo "::error::실패: $f"; tail -5 "$log"; fails=$((fails+1)); fi
  na=$((na + $(grep -o '원래 없음 [0-9]*' "$log" | tail -1 | grep -o '[0-9]*$' || echo 0)))
  echo "$(( $(date +%s) - s )) $f" >> "$times"
done
echo "칸 $shard/$total: 시험 $n 개 = 통과 $pass · 실패 $fails · 확인 못 함 $unk · 확인 못 함(알고 있음) $known   (시험 안의 '원래 없음' ${na}곳) · 오래 걸린 시험:"; sort -rn "$times" | head -8
if [ $known -gt 0 ]; then echo "::warning::이 칸에서 시험 ${known}개는 일부를 확인하지 못했어요(통과 아님). 까닭은 tools/verdict-known.txt"; cat "$miss"; fi
rm -f "$log" "$times" "$rec" "$miss"
test $((fails + unk)) -eq 0
