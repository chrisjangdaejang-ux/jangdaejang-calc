# 사람 확인 표본 고르기(최종 회차 30턴): 유형 9개 × (자동 통과·실패) 고루 + 열린 질문·연속 대화·P0 반례 우선
# python3 human_pick.py j3v2.json 30 > pick.txt  → 사람이 읽고 human_rN.json 에 '정답/부분/오답/보류 — 이유'로 적기
import json, sys, random
J = json.load(open(sys.argv[1])); N = int(sys.argv[2]) if len(sys.argv) > 2 else 30; random.seed(7)
P0 = {'qa0106', 'qa0206', 'qa0906', 'qa0607', 'qa0807', 'qa1007', 'qa0208', 'qa0408', 'qa1508', 's041'}
pick = [r for r in J if r['id'] in P0][:6]
for ty in ['apt', 'villa', 'offi', 'house', 'shop', 'building', 'land', 'factory', 'presale']:
  for ok in (True, False):
    g = [r for r in J if r['type'] == ty and r['ok_num'] == ok and r not in pick]
    if g: pick.append(random.choice(g))
op = [r for r in J if (r.get('dq') or {}).get('open') and r not in pick]; pick += random.sample(op, min(3, len(op)))
mt = [r for r in J if r['turn'] >= 3 and r not in pick]; pick += random.sample(mt, min(N - len(pick), len(mt))) if len(pick) < N else []
for r in pick[:N]:
  print(f"===== {r['id']}-{r['turn']} · {r['type']} · 숫자만 {'통과' if r['ok_num'] else '실패'} · DQ {(r.get('dq') or {}).get('score')}\n질문: {r['q']}\n자동 이유: {'; '.join(r['why'])[:300]}\n답: {r['a'][:1500]}\n")
