import json,sys,re
J=json.load(open(sys.argv[1])); import os
T=json.load(open(os.environ.get('TRUTH','truth.json'))); title=sys.argv[3]
def cause(r):
  w=' '.join(r['why']); t=r['tools'] or []
  if '㎡당/평당' in w: return '도구 결과 글자(표·말)가 ㎡당/평당 — '+('/'.join(sorted(set(t))))+' (PR #737 3.3㎡당 통일에 대부분 포함, 병합 뒤 재시험)'
  if '정답 숫자 없음' in w: return 'AI 가 고른 도구('+'/'.join(sorted(set(t)))+')와 화면 기준 도구의 기간·범위가 다름 또는 자료가 있는데 쓰지 않음'
  if '근거 없는 금액' in w: return 'AI 가 도구 결과에 없는 금액을 만들거나 계산(합·차 아닌)'
  if '기준일' in w: return '답의 기준일이 공개 자료 마지막 계약일과 다름(도구마다 기간 기준이 다름)'
  if '조건 바뀜' in w: return '질문 금액과 다른 조건으로 바꿔 말함'
  if '같은 기간' in w: return '같은 기간 값을 두 가지로 말함(도구 두 개 결과가 섞임)'
  return '확인 필요'
import os
H=json.load(open(os.environ['HUMAN'])) if os.environ.get('HUMAN') else {}
L=[f'# {title}\n','| 대화 | 턴 | 유형·의도 | 질문 | 자동 판정 이유 | 사람 판정 | 정답(공용 함수) 요약 | AI 도구 | 실제 답(앞부분) | 원인 추정 |','|---|---|---|---|---|---|---|---|---|---|']
for r in J:
  hv=H.get(f"{r['id']}-{r['turn']}",'')
  if r['ok'] and not hv: continue
  tr=T.get(r['id'],[None]*9)[r['turn']-1] if r['turn']-1 < len(T.get(r['id'],[])) else None
  ts=''
  if tr and tr.get('ok'):
    m=re.search(r'"head":"([^"]{0,160})',tr['json']); ts=(tr['call']['tool']+': '+(m.group(1) if m else tr['json'][:160]))
  esc=lambda s:s.replace('|','/').replace('\n',' ')
  L.append(f"| {r['id']} | {r['turn']} | {r['type']}·{r['intent'][:12]} | {esc(r['q'])} | {esc('; '.join(r['why']) or '통과')} | {esc(hv)} | {esc(ts)} | {esc(','.join(r.get('tools') or [])[:60])} | {esc(r['a'][:220])} | {esc(cause(r))} |")
from mask import mask
open(sys.argv[2],'w').write(mask('\n'.join(L)+'\n')); print(len(L)-3,'줄')
