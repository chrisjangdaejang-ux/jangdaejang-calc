# ChatGPT 나란히 비교 보고서(대표 12/26 21:21 KST "대화는 ChatGPT처럼, 숫자는 집예보")
# 쓰는 법: python3 cmp.py <v2 판정 json(judge2 결과)> <보고서.md> [ChatGPT 답 json]
#  - ChatGPT 답은 #612 댓글의 [GPT-CMP g01-1] … [/GPT-CMP] 칸을 자동으로 읽어요(gh api). 파일(json: {"g01-1": "답 원문"})을 주면 그것도 합쳐요.
#  - 같은 질문의 집예보 v2 답과 ChatGPT 답을 나란히 놓고, 두 답 모두 대화 품질(dq.py) 항목으로 채점해요.
#    ChatGPT 답은 바로가기·숫자 근거 항목이 '해당 없음'(웹 검색 숫자 — 집예보 공개 자료와 대조 안 됨)이에요.
import json, re, sys, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import dq as DQM
J = json.load(open(sys.argv[1])); OUT = sys.argv[2]
CASES = {c['id']: c for c in json.load(open(os.environ.get('CASES', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cases_cmp.json'))))}
G = {}
BLK = re.compile(r'\[GPT-CMP\s+(g\d+-\d+)\]\s*(.*?)\s*\[/GPT-CMP\]', re.S)
try:
  raw = subprocess.run(['gh', 'api', '--paginate', 'repos/chrisjangdaejang-ux/jangdaejang-calc/issues/612/comments', '--jq', '.[]|.body'], capture_output=True, text=True, timeout=120).stdout
  for k, v in BLK.findall(raw): G[k] = v          # 나중 댓글이 앞 댓글을 덮어써요(고쳐 붙인 답)
except Exception as e: print('#612 댓글 읽기 실패', str(e)[:80])
if len(sys.argv) > 3 and os.path.exists(sys.argv[3]): G.update(json.load(open(sys.argv[3])))
NAMES = {'DQ1기준': '기준 제안·기본값', 'DQ2항목이유': '항목마다 이유', 'DQ3핵심심층': '핵심·상위 심층', 'DQ4목적별': '목적·상황별', 'DQ5한계': '한계·확인할 점', 'DQ6이어묻기': '이어 묻기', 'DQ7바로가기': '주제 바로가기', 'DQ8숫자근거': '숫자=도구 원문'}
mark = lambda v: '—' if v is None else ('O' if v else 'X')
esc = lambda s: str(s).replace('|', '/').replace('\n', ' ')
rows = [r for r in J if r['id'].startswith('g')]
L = ['# ChatGPT 나란히 비교 — 대화는 ChatGPT처럼, 숫자는 집예보\n',
     f'- 집예보 v2 {len(rows)}턴 · ChatGPT 답 {sum(1 for r in rows if G.get(f"{r["id"]}-{r["turn"]}"))}턴 붙음(#612 [GPT-CMP] 칸)',
     '- 항목: ' + ' · '.join(f'{k[:3]} {v}' for k, v in NAMES.items()) + ' (O 통과 · X 실패 · — 해당 없음)',
     '- 집예보 숫자 판정 = 기존 8항목(경로·지역·근거·모순·3.3㎡당 등). ChatGPT 숫자는 웹에서 모은 값이라 집예보 공개 자료와 대조하지 않아요.\n',
     '| 대화-턴 | 유형 | 질문 | 집예보 대화 품질(점수 · 항목) | 집예보 숫자·기존 판정 | ChatGPT 대화 품질 | 집예보가 더 부족한 항목 |', '|---|---|---|---|---|---|---|']
S = {'v2': [], 'gpt': []}; gaps = {}
for r in rows:
  k = f"{r['id']}-{r['turn']}"; d = r.get('dq') or {'items': {}, 'score': 0}
  ga = G.get(k); gd = None
  if ga:
    cs = CASES.get(r['id'], {'qs': []}); gd = DQM.dq(r['q'], ga, None, asked=bool(re.search(r'(어떤|무슨) 기준|알려\s*주시면|까요\?', ga)) and len(ga) < 900, ctxq=' '.join(cs['qs'][:r['turn'] - 1]), web=True)
    S['gpt'].append(gd['score'])
  S['v2'].append(d['score'])
  worse = [NAMES[x] for x, v in d['items'].items() if v is False and gd and gd['items'].get(x)]
  for w in worse: gaps[w] = gaps.get(w, 0) + 1
  it = ' '.join(f'{x[:3]}{mark(v)}' for x, v in d['items'].items())
  L.append(f"| {k} | {r['type']} | {esc(r['q'][:60])} | {d['score']} · {it} | {'통과' if r['ok'] else '실패: ' + esc('; '.join(r['why'])[:120])} | "
           + (f"{gd['score']} · " + ' '.join(f'{x[:3]}{mark(v)}' for x, v in gd['items'].items() if v is not None) if gd else '(답 아직 없음)') + f" | {', '.join(worse) or '-'} |")
avg = lambda a: round(sum(a) / len(a)) if a else '-'
L.insert(4, f"- 평균 대화 품질 점수: 집예보 v2 {avg(S['v2'])} · ChatGPT {avg(S['gpt'])}" + (' · 집예보가 더 부족한 항목(턴 수): ' + ', '.join(f'{k} {v}' for k, v in sorted(gaps.items(), key=lambda x: -x[1])) if gaps else ''))
L.append('\n## 답 원문 나란히(집예보는 AI 글 + 화면 표 앞부분, ChatGPT 는 붙인 원문)\n')
for r in rows:
  k = f"{r['id']}-{r['turn']}"
  L.append(f"### {k} · {r['q']}\n")
  L.append('<table><tr><th width="50%">집예보 v2</th><th width="50%">ChatGPT</th></tr><tr><td valign="top">\n\n' + r['a'][:2200].replace('\n', '<br>') + '\n\n</td><td valign="top">\n\n' + (G.get(k) or '(#612 에 [GPT-CMP ' + k + '] 칸으로 붙여 주세요)')[:2200].replace('\n', '<br>') + '\n\n</td></tr></table>\n')
  d = r.get('dq') or {}
  if d.get('why'): L.append('- 집예보 대화 품질 부족: ' + '; '.join(d['why']) + '\n')
from mask import mask
open(OUT, 'w').write(mask('\n'.join(L) + '\n')); print(OUT, len(rows), '턴 · ChatGPT 답', sum(1 for r in rows if G.get(f"{r['id']}-{r['turn']}")), '· 평균 점수 v2', avg(S['v2']), '· ChatGPT', avg(S['gpt']))
