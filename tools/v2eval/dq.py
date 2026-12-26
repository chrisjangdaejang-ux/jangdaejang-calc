# 대화 품질 판정(대표 12/26 21:21 KST "대화는 ChatGPT처럼, 숫자는 집예보") — judge2.py·cmp.py 가 같이 씀
# 예시: ChatGPT 꼬마빌딩 답(기준 제안 → 기본값으로 바로 진행 → 표 → 상위 3곳 심층 → 나머지 장점·주의 → 목적별 정리 → 한계·확인할 점)
# 항목(턴마다 True 통과 / False 실패 / None 해당 없음):
#  DQ1 기준      — 열린 질문(순위·추천·어디·투자 괜찮을까): 기준을 제안하거나(되묻기라면 고를 거리 2개 이상) 정한 기본값을 밝히고 바로 진행
#  DQ2 항목이유  — 목록 답: 후보 2곳 이상을 글에서 이유와 함께 말함(표만 붙이고 끝내지 않음)
#  DQ3 핵심심층  — 첫 문단에 결론 숫자(핵심) · 목록 답이면 상위 후보 한 곳 이상을 두 가지 이상 근거로 깊게 설명
#  DQ4 목적별    — 열린 질문: 목적·상황(실거주/투자/수익형/예산·대출 조건 등) 두 갈래 이상으로 정리
#  DQ5 한계      — 숫자가 있는 답: 한계·확인할 점(과거 신고·호가 차이·은행 심사·서류 확인 등)
#  DQ6 이어묻기  — 다음에 물을 거리를 권함(글 끝 제안 또는 이어 묻기 단추) — 되묻기 턴은 그 자체로 통과
#  DQ7 바로가기  — 답 끝 화면 바로가기가 있고 질문 주제와 맞음(세금→세금 계산기, 상가→상가·건물 지도/매물 가격 확인 …)
#  DQ8 숫자근거  — 숫자는 도구 원문에만 근거(judge2 '근거있는숫자' 그대로)
import re
OPEN = re.compile(r'순위|추천|어디|어느\s*(동|지역|단지|곳|쪽)|좋은\s*(곳|동|단지|데|지역)|유망|골라|TOP|탑\s*\d|베스트|투자하면|투자\s*가치|투자할\s*만|괜찮을까|괜찮은\s*(곳|데)|살\s*만한|할\s*만한|갭\s*투자|지금\s*(사도|해도)|비교해')
CRIT = re.compile(r'(어떤|무슨)\s*기준|기준(을|은|으로)?\s*(정하|제안|골라|잡|세워)|기준으로\s*(골랐|정리했|뽑았|비교했|순위|봤|찾았|추렸)|순위\s*기준|(별도|따로|특별한)\s*(기준|조건|말씀)[^.\n]{0,20}(없|않)|말씀(하지|이)\s*않으셔서|(가정|전제)(했|하고|해서|하면)|기본값|기본으로|우선\s*[^.\n]{0,24}(기준|으로)\s*(보|정리|골라|찾)|조건(으로|에 맞춰)\s*(찾|골라|정리)|탐색\s*기준|(을|를)\s*대상으로|기준으로\s*(정리|비교|골라)|(종합|함께)\s*(보|비교|고려|살펴)|(정해지지|말씀하지|알려\s*주지|정하지)\s*않(아|으셔서)|(골라|추려|뽑아)\s*봤|기준으로\s*삼|살펴[^.\n]{0,20}골라')
OPT = re.compile(r'(^|\n)\s*(\d[.)]|[-•·①②③④⑤])\s*\S|(이나|또는|아니면)\s')
REASON = re.compile(r'역(까지|에서|과)|도보|거래가?\s*(많|적|\d)|가장\s*(낮|높|싸|넓|가까|많)|눈에\s*띄|이라서|라서|여서|이어서|때문|장점|강점|유리|부담|주의|낮아|높아|낮고|높고|가까|넓|저렴|싸고|싸요|비싸|역세권|신축|준공|연식|입지|수요|공실|수익률|상권|교통|학군|개발|정비|호재|규모|차이')
NAME = re.compile(r'([가-힣]{1,6}(동|읍|면|리|가)\b|[가-힣A-Za-z0-9]{2,}(아파트|오피스텔|빌라|타워|파크|자이|힐스테이트|푸르지오|래미안|아이파크|e편한세상|단지|빌딩|\d단지)|\d+\s*위|첫\s*번째|두\s*번째)')
DEEP = re.compile(r'눈에\s*띄|1\s*위|첫\s*번째|가장\s*(먼저|눈여겨|추천|유리|싼|저렴|넓|가까)|우선\s*(검토|추천|볼)|눈여겨|상위|대표적으로|특히')
PURP = re.compile(r'(실거주|직접\s*(살|거주)|투자|임대|수익형|개발형|시세\s*차익|장기\s*보유|단기|신혼|자녀|은퇴|예산|대출|현금|자기\s*자금|무주택|1주택|다주택|월세\s*수익|리모델링|신축)[^.\n]{0,40}(라면|이라면|이면|하신다면|려면|경우|목적|용도|분께|분이라면|에게는?|쪽이라면)|(라면|이라면|경우|목적이면)[^.\n]{0,40}(실거주|투자|임대|수익|개발|예산|대출|현금)')
LIMIT = re.compile(r'다만|단,|주의|한계|확인(이|해|하|할|된|되)|다를\s*수|달라질\s*수|아니에요|아닙니다|과거\s*(거래|신고)|신고(된|가)\s*(과거|늦)|호가|실사|등기|건축물대장|토지이용계획|은행\s*(심사|감정)|단정|어림|참고(용|로|만|해|하)|가정|반영하지\s*않|빠져|포함하지\s*않|정확한\s*[^.\n]{0,10}(은|는)|될\s*수\s*있|추가될|초과하면|경우로\s*(했|계산)|기준이며|(이면|라면)\s*달라|별도(이|로|예)')
NEXTQ = re.compile(r'볼까요|드릴까요|드릴게요|볼게요|해\s*드려요|알려\s*주시면|알려주시면|원하시면|궁금하시면|말씀해\s*주시면|이어서|더\s*(보|좁혀|찾)|다음(으로|에는)|비교해\s*(볼|드릴)|골라\s*주시면|확인해\s*보세요|물어\s*보세요')
FOLLOW = re.compile(r'그중|그 중|거기|그거|그 단지|그 건물|\d\s*위(랑|와|하고)|비교해|정리해|다시|말고|만\s*(보여|남겨|골라)|순으로|으로\s*(바꿔|고쳐|정정)|이하만|이상만|도\s*같은\s*기준|는\?$|은\?$|얼마(야|예요)?\??$|매물이야|필요해\??$')
FEED = {'👍', '👎', '오류·의견', '오류·의견 ›', '다시 시도'}
PERIOD = re.compile(r'^최근\s*\d+\s*(개월|년)$|기간 보기|^접기$|^더 보기$')
# 답 끝 바로가기 이름(assets/asst-view.js shortcuts + 도구 링크) — 주제별로 맞는 이름
TOPIC = [('cgt', re.compile(r'양도세|양도소득세|비과세'), r'양도세', r'tax/(#cgt|transfer)'),
         ('acq', re.compile(r'취득세|부대\s*비용|중개\s*보수|복비'), r'취득세|부대비용', r'tax/(#acq|cost)'),
         ('cpt', re.compile(r'종부세|종합부동산세|보유세|재산세'), r'종부세|재산세', r'tax/#cpt'),
         ('cy', re.compile(r'청약|가점|특별공급|분양\s*공고|당첨'), r'청약', r'chungyak/'),
         ('check', re.compile(r'나왔는데|매물|적당해|적당한\s*가격|비싼\s*거|싼\s*거|호가'), r'매물 가격 확인', r'check/'),
         ('loan', re.compile(r'대출|LTV|DSR|주담대|한도'), r'대출|상가·건물|토지 지도', r'loan/|k=bld|kd=bld|t=comm|kd=land'),
         ('land', re.compile(r'토지|땅|임야|농지|대지\b|지목'), r'토지|매물 가격 확인', r'kd?=land|t=land|check/'),
         ('comm', re.compile(r'상가|건물|빌딩|공장|창고|사무실'), r'상가·건물|매물 가격 확인|토지 지도', r'kd?=bld|t=comm|check/'),
         ('rent', re.compile(r'전세|월세|전월세|보증금|전세가율'), r'전월세|전세', r'jeonse/'),
         ('sise', re.compile(r''), r'내 집 시세|지도|시세|단지', r'mine/|map/')]
def topic(q):
  for k, rx, ok, hx in TOPIC:
    if rx.search(q): return k, ok, hx
  return TOPIC[-1][0], TOPIC[-1][2], TOPIC[-1][3]
def bot_rows(t):
  return [r for r in t.get('rows', [])[1:] if 'me' not in str(r.get('c', '')).split()]
def links_btns(t):
  """답 줄의 바로가기 링크(이름·주소)·이어 묻기 단추 — 3회차부터 run.py 가 저장(links·btns, 단추는 data-qv 가 있는 것만 = 이어 묻기).
     예전 원문은 글자로 어림(' ›' 로 끝나는 줄 = 링크, '…도 보기' 같은 줄 = 이어 묻기)"""
  L, B = [], []
  for r in bot_rows(t):
    if 'links' in r or 'btns' in r:
      L += [(x[0].rstrip('›↗ ').strip(), x[1] or '') for x in r.get('links') or [] if x and x[0] and not str(x[1] or '').startswith('http')]
      B += [x[0] for x in r.get('btns') or [] if x and x[0] and x[1]]
    else:
      for ln in str(r.get('t', '')).split('\n'):
        s = ln.strip()
        if not s or '\t' in s: continue
        if s.endswith('›'): L.append((s.rstrip('›↗ ').strip(), ''))
        elif len(s) <= 24 and re.search(r'도 보기$|까요\??$|\?$|해 보기$|비교$|찾기$', s) and s != '틀린 내용이 있나요?': B.append(s)
  L = [x for x in L if x[0] not in FEED and not re.match(r'^(오류|최근 거래 더 보기|\d{4}\.\d)', x[0])]
  B = [x for x in B if x not in FEED and x != '집예보 비서' and not PERIOD.search(x) and not x.startswith('이 답')]
  return L, B
def paras(a): return [p.strip() for p in re.split(r'\n\s*\n', a) if p.strip()]
def has_num(s): return bool(re.search(r'\d[\d,.]*\s*(억|만|원|%|건|점|곳|㎡)', s))
def dq(q, a_txt, t=None, asked=False, ground_ok=None, ctxq='', is_list=None, web=False, a_all=None):
  """q=이번 질문, a_txt=AI가 쓴 글(화면 표·카드 앞), t=run 턴 원문(링크·단추), ground_ok=judge2 근거있는숫자, ctxq=앞 질문들(주제·열린 질문 판단), web=ChatGPT 답(바로가기·숫자 근거 해당 없음)"""
  qq = q + ' ' + ctxq[-200:]
  opn = bool(OPEN.search(q)) or (bool(OPEN.search(ctxq)) and len(q) < 40 and not re.search(r'취득세|양도세|대출|가점', q))
  full = '\n'.join(str(r.get('t', '')) for r in bot_rows(t)) if t else a_txt
  a_all = a_all or a_txt   # 화면에 보이는 글 전체(표·카드 설명 포함) — 한계·이어 묻기는 사용자가 보는 글 전체로
  if is_list is None:
    is_list = opn and (bool(re.search(r'순위·대상|후보 \d+곳|\d+곳 · 전체 \d+곳|추천 순|낮은 거래 \d+건|높은 거래 \d+건|높은 동|낮은 동', full)) or len(re.findall(r'(^|\n)\s*\d+[.)]\s', full)) >= 3 or len(re.findall(r'(^|\n)\|?\s*\d+\s*(\||\t)', full)) >= 3)
  if is_list: asked = False   # 목록을 보여 주고 끝에 묻는 답은 되묻기가 아님
  # 이어 묻기 턴(앞 답을 받아 좁히거나 비교·정리하라는 말)은 기준 제안·목적별 정리를 새로 요구하지 않음(3회차 cases_style_live 판정 한계)
  follow = bool(ctxq.strip()) and bool(FOLLOW.search(q)) and not re.search(r'추천해|순위\s*알려|어디가\s*좋', q)
  said = bool(re.search(r'\d\s*(억|천|만)|실거주|투자|역\s*가까|학군|신축|넓은|면적|㎡|평형|수익률|순위\s*\d|TOP|\d+\s*(개|곳)', q))   # 사용자가 이번 말에 기준을 줌
  D, why = {}, []
  P = paras(a_txt); first = P[0] if P else ''
  # DQ1 기준
  if opn and not follow:
    if asked: D['DQ1기준'] = len(OPT.findall(a_txt)) >= 2 or bool(CRIT.search(a_txt))
    else:
      qm = re.findall(r'\d+(?:\.\d+)?\s*억|실거주|투자|역|학군|신축|넓은', q)
      D['DQ1기준'] = bool(CRIT.search(a_txt)) or (said and any(re.sub(r'\s', '', x) in re.sub(r'\s', '', a_txt) for x in qm))   # 사용자가 준 기준을 받아 그대로 진행
    if not D['DQ1기준']: why.append('기준 제안·기본값 밝힘 없음')
  else: D['DQ1기준'] = None
  # DQ2 항목 이유
  if is_list and not asked:
    sents = re.split(r'(?<=[.요다])\s+|\n', a_txt)
    hit = {NAME.search(s).group(0) for s in sents if NAME.search(s) and REASON.search(s)}
    rowr = len(re.findall(r'(^|\n)\s*\d+\.\s[^\n]*(현황|확인할 점|장점|주의|이유)', full))   # 후보 행마다 붙은 이유(현황·확인할 점) — 사용자가 보는 표 안 이유도 인정
    D['DQ2항목이유'] = len(hit) >= 2 or rowr >= 3
    if not D['DQ2항목이유']: why.append(f'후보별 이유 {len(hit)}곳(2곳 이상 필요)')
  else: D['DQ2항목이유'] = None
  # DQ3 핵심·심층
  if not asked and a_txt:
    core = has_num(first[:260]) or has_num(a_txt[:260])
    deep = True
    if is_list:
      NU = r'\d[\d,.]*\s*(억|만|원|%|㎡|평|년|분|m)'
      deep = any(len(a_txt[m.start():m.start() + 400]) >= 90 and len(re.findall(NU, a_txt[m.start():m.start() + 400])) >= 2 for m in DEEP.finditer(a_txt)) or \
             any(NAME.search(p) and len(re.findall(NU, p)) >= 3 and len(p) >= 140 for p in P[1:])
    D['DQ3핵심심층'] = core and deep
    if not core: why.append('첫 문단에 결론 숫자 없음')
    if not deep: why.append('상위 후보 심층 설명 없음')
  else: D['DQ3핵심심층'] = None
  # DQ4 목적·상황별
  if opn and not asked and not follow:
    n = len({m.group(0)[:6] for m in PURP.finditer(a_txt)})
    need = 1 if re.search(r'실거주|투자|임대|수익|신혼|자녀|은퇴|직접\s*(살|거주)', q + ' ' + ctxq) else 2
    D['DQ4목적별'] = n >= need
    if not D['DQ4목적별']: why.append(f'목적·상황별 정리 {n}갈래({need}갈래 이상 필요)')
  else: D['DQ4목적별'] = None
  # DQ5 한계
  if not asked and has_num(a_txt):
    D['DQ5한계'] = bool(LIMIT.search(a_all))
    if not D['DQ5한계']: why.append('한계·확인할 점 없음')
  else: D['DQ5한계'] = None
  # DQ6 이어 묻기
  L, B = links_btns(t) if t else ([], [])
  if asked: D['DQ6이어묻기'] = True
  else:
    tail = ' '.join(re.split(r'(?<=[.?요다])\s+', a_txt)[-3:]) + ' ' + ' '.join(re.split(r'(?<=[.?요다])\s+', re.sub(r'(틀린 내용이 있나요\?|이 답, 도움이 됐나요\?).*', '', a_all, flags=re.S))[-4:])
    D['DQ6이어묻기'] = bool(NEXTQ.search(tail)) or bool(B)
    if not D['DQ6이어묻기']: why.append('이어 물을 거리 제안 없음')
  # DQ7 바로가기
  if web: D['DQ7바로가기'] = None
  else:
    tp, okrx, okh = topic(q if topic(q)[0] != 'sise' else qq)
    if not L: D['DQ7바로가기'] = False; why.append('바로가기 없음')
    else:
      D['DQ7바로가기'] = any(re.search(okrx, x[0]) or (x[1] and re.search(okh, x[1])) for x in L)
      if not D['DQ7바로가기']: why.append(f'바로가기 주제 다름(주제 {tp}: ' + ','.join(x[0] for x in L[-3:]) + ')')
  # DQ8 숫자 근거
  D['DQ8숫자근거'] = None if web else ground_ok
  if D['DQ8숫자근거'] is False: why.append('도구 원문에 없는 숫자')
  app = [v for v in D.values() if v is not None]
  return {'items': D, 'why': why, 'score': round(sum(app) / max(1, len(app)) * 100), 'ok': all(app) if app else True, 'open': opn, 'list': bool(is_list), 'links': [x[0] for x in L][-6:], 'btns': B[:6]}

# ---- 비교 문장·정렬 검사(ChatGPT #612 8094… 요청 — g03 '목련마을SK가 면적이 가장 넓다'인데 표에는 SK-VIEW 84.9㎡가 더 넓음) ----
# 정확성 검사라 기존 통과 조건에 넣어요(judge2 chk '비교정렬'). 답에 붙은 표(탭 구분 표 · '1. …' 순위 목록)와 AI 글의 '가장 ~' 문장을 대조.
def _tables(a):
  T, L = [], a.split('\n'); i = 0
  while i < len(L):
    if '\t' in L[i] and re.search(r'단지|전용|매매|거래|대상|가격|면적', L[i]) and not re.search(r'\d', L[i].split('\t')[0]):
      hd = [h.strip() for h in L[i].split('\t')]; rows = []; j = i + 1
      while j < len(L) and L[j].count('\t') == L[i].count('\t'):
        rows.append([c.strip() for c in L[j].split('\t')]); j += 1
      if rows: T.append((hd, rows))
      i = j
    else: i += 1
  return T
def _won(s):
  m = re.search(r'(\d[\d,]*(?:\.\d+)?)\s*억(?:\s*(\d[\d,]*)\s*만)?|(\d[\d,]*)\s*만', s)
  if not m: return None
  f = lambda x: float(x.replace(',', ''))
  return f(m.group(1)) * 10000 + (f(m.group(2)) if m.group(2) else 0) if m.group(1) else f(m.group(3))
def _val(col, s):
  if re.search(r'전용|면적|㎡', col): m = re.search(r'(\d+(?:\.\d+)?)\s*㎡', s); return float(m.group(1)) if m else None
  if re.search(r'거래$|건수|거래 수', col): m = re.search(r'(\d+)\s*건', s); return int(m.group(1)) if m else None
  return _won(s)
ADJ = [(r'넓|크게|큰', 'area', max), (r'좁|작은', 'area', min), (r'거래[^.\n]{0,8}많|많이\s*거래', 'cnt', max), (r'거래[^.\n]{0,8}적', 'cnt', min),
       (r'낮|싸|저렴', 'price', min), (r'높|비싸', 'price', max)]
def cmp_check(a_txt, a_full):
  """돌려줌: 문제 목록(빈 목록 = 통과), 검사한 문장 수"""
  bad, n = [], 0
  for hd, rows in _tables(a_full):
    names = [re.sub(r'\s*›$', '', r[0]) for r in rows]
    core = [nm.split()[-1] if len(nm.split()) > 1 else nm for nm in names]
    cols = {'area': next((k for k, h in enumerate(hd) if re.search(r'전용|면적', h)), None),
            'price': next((k for k, h in enumerate(hd) if re.search(r'매매|가격|거래가|전세|보증금', h) and not re.search(r'거래$|수', h)), None),
            'cnt': next((k for k, h in enumerate(hd) if re.search(r'거래$|건수|거래 수', h)), None)}
    for s in re.split(r'(?<=[.요다])\s+|\n', a_txt):
      if '가장' not in s or re.search(r'갭|차액|차이|전세가율|역|도보|수익률', s): continue
      pos = s.index('가장'); seg = s[pos:pos + 25]
      hit = [(s.rfind(c, 0, pos), k) for k, c in enumerate(core) if c and s.rfind(c, 0, pos) >= 0]
      if not hit: continue
      k0 = max(hit)[1]   # '가장' 바로 앞에 나온 후보(3회차: 뒤 후보로 잘못 붙이던 g03 거짓 실패 고침)
      for rx, kind, fn in ADJ:
        if re.search(rx, seg if kind != 'cnt' else s[max(0, pos - 12):pos + 25]):
          c = cols.get(kind)
          if kind == 'price' and re.search(r'거래[^.\n]{0,4}(가장\s*)?(많|적)', seg): continue
          if c is None: break
          vals = [(_val(hd[c], r[c]) if c < len(r) else None) for r in rows]
          okv = [v for v in vals if v is not None]
          if not okv or vals[k0] is None: break
          n += 1
          if vals[k0] != fn(okv):
            best = names[vals.index(fn(okv))]
            bad.append(f"'{core[k0]} {seg[:12]}' ↔ 표에서는 {best}({hd[c]} {fn(okv)})")
          break
  # 순위 목록 정렬·중복('높은 순'·'낮은 순')
  L = a_full.split('\n')
  for i, ln in enumerate(L):
    m = re.search(r'(높은|낮은)\s*순\s*$', ln.strip())
    if not m: continue
    rows = []
    for x in L[i + 1:i + 30]:
      if re.match(r'^\d+\.\s', x.strip()): rows.append(x.strip())
      elif rows: break
      elif x.strip() and not x.startswith('순위'): break
    pv = []; per = '3.3㎡당' in ln
    for r in rows:
      if per:   # 캡션이 '3.3㎡당 가격 높은 순'이면 괄호 안 3.3㎡당 값으로
        mm = re.search(r'3\.3㎡당\s*([^)]+)\)', r); pv.append(_won(mm.group(1)) if mm else None); continue
      segs = [g for g in r.split(' — ') if re.search(r'\d\s*(억|만)', g) and '3.3㎡당' not in g.split('(')[0] and '㎡' not in g.split('(')[0]]
      pv.append(_won(segs[0]) if segs else None)
    body = [re.sub(r'^\d+\.\s*', '', r) for r in rows]
    if len(body) != len(set(body)) and len(body) > 1: bad.append('같은 거래가 목록에 두 번')
    pp = [v for v in pv if v is not None]
    if len(pp) >= 2:
      n += 1
      okk = all(pp[j] >= pp[j + 1] for j in range(len(pp) - 1)) if m.group(1) == '높은' else all(pp[j] <= pp[j + 1] for j in range(len(pp) - 1))
      if not okk: bad.append(f"'{m.group(1)} 순' 목록 순서가 금액과 다름({', '.join(str(int(v)) for v in pp[:6])})")
  return bad, n

# ---- 숫자 근거 세부(ChatGPT #612 13:37Z — '100만 이상 숫자 집합·모든 쌍 차이 허용'은 느슨함) ----
KEYNUM = re.compile(r'"([a-zA-Z_][a-zA-Z0-9_]*)"\s*:\s*(-?\d+(?:\.\d+)?)')
def list_rows(a_full):
  """답에 붙은 후보 행(표의 이름 열 · '1. …' 순위 목록) → [(이름, 금액들)]"""
  R = []
  for hd, rows in _tables(a_full):
    for r in rows:
      nm = re.sub(r'\s*›$', '', r[0]); R.append((nm, [v for v in (_won(c) for c in r[1:]) if v]))
  for ln in a_full.split('\n'):
    m = re.match(r'^\s*\d{1,2}\.\s+([가-힣A-Za-z][^\t—]*?)\s*(?:\t|—)(.*)$', ln)
    if m and re.search(r'\d\s*(억|만)', m.group(2)):
      vs = [v for v in (_won(g) for g in re.findall(r'\d[\d,]*(?:\.\d+)?\s*억(?:\s*\d[\d,]*\s*만)?|\d[\d,]*\s*만', m.group(2))) if v]
      R.append((m.group(1).strip(), vs))
  return R
def ground_detail(a_txt, a_full, outs):
  """돌려줌: 문제 목록. ① 단지·행 결합: 글에서 A 단지와 함께 말한 금액이 표의 다른 단지 값이고 A 행에는 없음
     ② %p 역할: 도구가 %p(키 이름 pp·pt·point)로 준 값을 '%'로 말함 ③ 근거 없는 %: 비율 문장의 %가 도구 값·질문에 없음"""
  bad = []
  R = [(nm, vs) for nm, vs in list_rows(a_full) if vs]
  if len(R) >= 2:
    core = [(nm.split()[-1] if len(nm.split()) > 1 else nm) for nm, _ in R]
    for s in re.split(r'(?<=[.요다])\s+|\n', a_txt):
      if '\t' in s: continue
      for k, c in enumerate(core):
        if len(c) < 2 or c not in s or re.fullmatch(r'아파트|오피스텔|빌라|다가구|단독|상가|건물|토지|공장|창고|단지|기준', c): continue
        seg = s[s.index(c):s.index(c) + 70]
        cut = [seg.find(c2, len(c)) for j, c2 in enumerate(core) if c2 != c and len(c2) >= 2 and seg.find(c2, len(c)) >= 0]
        if cut: seg = seg[:min(cut)]
        for m in re.finditer(r'\d[\d,]*(?:\.\d+)?\s*억(?:\s*\d[\d,]*\s*만)?\s*원?|\d[\d,]*\s*만\s*원', seg):
          v = _won(m.group(0))
          if not v or v < 1000: continue
          same = [j for j in range(len(R)) if core[j] == c]   # 같은 이름 행(표·목록 두 곳에 나온 같은 단지)
          mine = any(abs(v - x) <= max(1, x * 0.006) for j in same for x in R[j][1])
          other = [R[j][0] for j in range(len(R)) if core[j] != c and c not in R[j][0] and any(abs(v - x) <= max(1, x * 0.006) for x in R[j][1])]
          if not mine and other: bad.append(f"'{c}' 와 함께 말한 {m.group(0).strip()} 은 표에서 {other[0]} 값")
  kv = KEYNUM.findall(outs or '')
  pp = {round(abs(float(v)), 1) for k, v in kv if re.search(r'(^|_)(pp|pt|point|ppt)($|_)|_pp$|Pp$', k)}
  allv = {abs(float(v)) for k, v in kv} | {float(x) for x in re.findall(r'(\d+(?:\.\d+)?)\s*%', outs or '')}
  for s in re.split(r'(?<=[.요다])\s+|\n', a_txt):
    if '\t' in s: continue
    for m in re.finditer(r'(\d+(?:\.\d+)?)\s*%(?!\s*p|포인트)', s):
      x = float(m.group(1))
      if pp and round(x, 1) in pp and re.search(r'(전세가율|비율|수익률|공실률|비중)[^.\n]{0,30}' + re.escape(m.group(1)) + r'\s*%\s*(높|낮|올|내|상승|하락|늘|줄|오르|떨어)', s):
        bad.append(f"%p 값 {m.group(1)}을 '%'로 말함")
      elif re.search(r'전세가율|수익률|공실률|비율|LTV|DSR|금리|세율|상승률|하락률|변동률|높아|낮아|올랐|내렸', s) and x not in (100.0,) and allv and not any(abs(x - y) <= max(0.06, y * 0.02) or abs(x - round(y)) < 0.01 for y in allv):
        bad.append(f'근거 없는 % {m.group(1)}%')
  return bad
def diff_ok(v, sent, nums, a_txt):
  """두 도구 값의 차로 낸 금액은 '차이·갭·차액·더 비싸/싸' 문장에서, 두 값 중 하나가 답에 함께 나올 때만 인정"""
  if not re.search(r'차이|차액|차익|갭|빼면|뺀|더\s*(비싸|싸|높|낮|들|필요)|만큼|남는|모자|보다[^.\n]{0,20}(낮|높|싸|비싸|적|많|크|작)', sent): return False
  shown = {x for x in nums if re.search(r'\d', str(x))}
  for x in nums:
    for y in nums:
      if x > y and abs((x - y) - v) <= max(1, v * 0.002):
        sx = f'{x:,.0f}'; sy = f'{y:,.0f}'
        if any(abs(x - z) <= max(1, x * 0.006) or abs(y - z) <= max(1, y * 0.006) for z in _moneys_all(a_txt)): return True
  return False
def _moneys_all(t):
  return [v for v in (_won(g) for g in re.findall(r'\d[\d,]*(?:\.\d+)?\s*억(?:\s*\d[\d,]*\s*만)?|\d[\d,]*\s*만', t)) if v]
# ---- 고정 회귀(cases 의 reg) ----
def reg_check(rule, a_txt, a_full, chk, dqr, io=None):
  bad = []
  for x in io or []:
    m = re.match(r'\{"ok":false,"why":"([a-z_]+)"', x.get('out') or '')
    if m and m.group(1) in rule.get('no_fail_why', []): bad.append(f"도구 {x.get('name')} 실패({m.group(1)})")
  if rule.get('need_ok_kind'):   # 그 종류 자료를 쓴 도구가 한 번은 성공해야(중간에 가드가 잘못된 종류를 막는 것은 괜찮음)
    okk = [x for x in io or [] if (x.get('out') or '').startswith('{"ok":true') and re.search(r'"kind"\s*:\s*"(' + '|'.join(rule['need_ok_kind']) + ')"', str(x.get('args') or ''))]
    if not okk: bad.append('맞는 종류(' + '/'.join(rule['need_ok_kind']) + ') 도구 성공 0번')
  for k in rule.get('need_chk', []):
    if chk.get(k) is False: bad.append(f'{k} 실패')
  for rx in rule.get('must', []):
    if not re.search(rx, a_full): bad.append(f'필요한 내용 없음({rx})')
  R = list_rows(a_full); amts = [max(vs) for nm, vs in R if vs]
  if 'min_rows' in rule and len(R) < rule['min_rows']: bad.append(f"후보 {len(R)}곳(<{rule['min_rows']})")
  if 'max_money' in rule and any(x > rule['max_money'] for x in amts): bad.append(f"기본 범위 밖 후보({int(max(amts))}만 > {rule['max_money']}만)")
  if 'min_money' in rule and amts and min(amts) < rule['min_money']: bad.append(f"기본 범위 밖 후보({int(min(amts))}만 < {rule['min_money']}만)")
  for k in rule.get('need', []):
    v = chk.get(k) if k in chk else ((dqr or {}).get('items') or {}).get(k)
    if v is False: bad.append(f'{k} 실패')
  if 'min_btns' in rule and len((dqr or {}).get('btns') or []) < rule['min_btns'] and not len(re.findall(r'(^|\n)\s*[-•·]\s*\S', a_txt)) >= rule['min_btns']: bad.append(f"고를 조건(이어 묻기) {len((dqr or {}).get('btns') or [])}개(<{rule['min_btns']})")
  if 'forbid' in rule:
    for f in rule['forbid']:
      if re.search(f, a_txt): bad.append(f'금지 문구 {f}')
  return bad
