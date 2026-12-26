# v2 평가 판정기 2판 — ChatGPT #612 8086703422 지적 반영(거짓 합격·거짓 실패)
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import dq as DQM   # 대화 품질(대표 12/26 21:21)
from collections import defaultdict
CASES={c['id']:c for c in json.load(open(os.environ.get('CASES','cases.json')))}
TR=json.load(open(os.environ.get('TRUTH','truth.json'))); RUN=json.load(open(sys.argv[1])); OUT=sys.argv[2]
V1=os.environ.get('V1')=='1'
SCR=json.load(open(os.environ['SCR'])) if os.environ.get('SCR') and os.path.exists(os.environ['SCR']) else {}
def num(s): return float(s.replace(',',''))
MONEY=re.compile(r'(\d[\d,]*(?:\.\d+)?)\s*억(?:\s*(\d[\d,]*)\s*만)?|(\d[\d,]*(?:\.\d+)?)\s*만(?!\s*(?:명|가구|세대|건|곳|개))')
def moneys(t):
  o=[]
  for m in MONEY.finditer(t):
    o.append(num(m.group(1))*10000+(num(m.group(2)) if m.group(2) else 0) if m.group(1) else num(m.group(3)))
  return o
def money_spans(t):
  for m in MONEY.finditer(t):
    v=num(m.group(1))*10000+(num(m.group(2)) if m.group(2) else 0) if m.group(1) else num(m.group(3)); yield v,m.start(),m.end()
WON=re.compile(r'(?<![\d.])(\d{1,3}(?:,\d{3})+|\d{4,})\s*원')
def wons(t): return [num(x) for x in WON.findall(t)]
def pcts(t): return [float(x) for x in re.findall(r'(\d+(?:\.\d+)?)\s*%',t)]
def cnts(t): return [num(x) for x in re.findall(r'(\d[\d,]*)\s*건',t)]
DATE=re.compile(r'(20\d\d)\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})')
def dates(t): return {f'{int(a)}{int(b):02d}{int(c):02d}' for a,b,c in DATE.findall(t)}
def jsonnums(s): return [float(x) for x in re.findall(r'"[a-zA-Z_]+":(-?\d+(?:\.\d+)?)',s)]
def near(v,S,tol=0.011): return any(abs(v-x)<=max(1,abs(x)*tol) for x in S)
KN={'일':1,'이':2,'삼':3,'사':4,'오':5,'육':6,'칠':7,'팔':8,'구':9}
def kornum(t):
  t=t.replace('이옥','이억'); o=[]
  for m in re.finditer(r'([일이삼사오육칠팔구]?십?[일이삼사오육칠팔구]?)\s*억(?:\s*([일이삼사오육칠팔구])\s*천)?',t):
    x=m.group(1)
    if not x: continue
    mm=re.match(r'([일이삼사오육칠팔구])?(십)?([일이삼사오육칠팔구])?$',x); v=(KN.get(mm.group(1),1)*10+KN.get(mm.group(3),0)) if mm.group(2) else KN.get(mm.group(1) or mm.group(3),0)
    o.append(v*10000+(KN[m.group(2)]*1000 if m.group(2) else 0))
  for m in re.finditer(r'(\d+)\s*억\s*(\d)\s*천',t): o.append(int(m.group(1))*10000+int(m.group(2))*1000)
  return o
VOICE=re.compile(r'이옥|[일이삼사오육칠팔구십]+\s*억')
def answer(t):
  rows=[r['t'] for r in t.get('rows',[])][1:]
  s='\n'.join(rows); s=re.sub(r'이 답, 도움이 됐나요\?.*','',s,flags=re.S); s=re.sub(r'틀린 내용이 있나요\?.*','',s,flags=re.S)
  return s.replace('집예보 비서','',1).strip()
def tool_io(bodies):
  """그 턴 서버 요청 본문에서 도구 호출(이름·인자)과 결과(원문)만 — 대화 기록은 빼요"""
  calls={}; outs=[]
  for b in bodies:
    try: j=json.loads(b)
    except Exception: continue
    for it in j.get('items') or []:
      if it.get('type')=='function_call': calls[it.get('call_id')]={'name':it.get('name'),'args':it.get('arguments')}
      if it.get('type')=='function_call_output': outs.append({'id':it.get('call_id'),'out':it.get('output') or ''})
  res=[]
  for o in outs:
    c=calls.get(o['id'],{}); res.append({'name':c.get('name'),'args':c.get('args'),'out':o['out']})
  return res
ASK=re.compile(r'까요\?|알려 주시면|알려주시면|알려 주세요|말씀해 주시면|확인해 주시면|골라 주세요|인가요\?|건가요\?|어느 [^\n]{0,20}인지')
SGG=re.compile(r'([가-힣]{1,4}(?:구|군|시))(?=[\s,.)·에은는의도로을를이가]|$)')
TYW={'apt':'아파트|단지','villa':'빌라|다세대|연립','offi':'오피스텔','house':'단독|다가구|주택','shop':'상가|상권|사무실','building':'건물|빌딩','factory':'공장|창고','land':'토지|땅|대지|임야|밭|논|농지|지목','presale':'분양권'}
ROLE_OTHER=re.compile(r'(대출|한도|보증금|전세|월세|융자|LTV|DSR|DTI|상환|이자|필요한 현금|자기자본|세금|취득세|양도세)')
def key_figs(truth,q):
  """정답의 핵심 숫자(가격·건수 등) — 모두 맞춰야 함. [(이름, 값, 종류 money|cnt|pct|score)]"""
  j=json.loads(truth['json']); v=j.get('value') or {}; tool=truth['call']['tool']; K=[]
  if tool=='recent_trades':
    if '전세가율' in q and v.get('jeonseRatio'): K=[('전세가율',v['jeonseRatio']['pct'],'pct')]
    elif '전세' in q and v.get('jeonse'): K=[('전세 시세',v['jeonse'],'money')]
    elif v.get('recent3d'): K=[('최근 3개월 가운데값',v['recent3d']['med'],'money'),('최근 3개월 건수',v['recent3d']['n'],'cnt')]
  elif tool=='region_lease':
    rows=' '.join(v.get('rows') or [])
    sale=re.search(r'매매 중간값 — ([^—]+) —',rows); jn=re.search(r'전세 중간값 — ([^—]+) —',rows); wl=re.search(r'월세\(보증금·월세\) 중간값 — ([^—]+) —',rows)
    if '전세가율' in q and v.get('ratio') is not None: K=[('전세가율',v['ratio'],'pct')]
    elif '월세' in q and wl: K=[('월세 보증금',moneys(wl.group(1))[0],'money')]
    elif '전세' in q and jn: K=[('전세 중간값',moneys(jn.group(1))[0],'money')]
    elif '수익률' in q and v.get('yield') is not None: K=[('수익률(짝)',v['yield'],'pct')]
    elif sale: K=[('매매 중간값',moneys(sale.group(1))[0],'money')]
  elif tool=='area_trades':
    txt=(v.get('rows') or [''])[0]
    for m in re.finditer(r'최근 (1개월|3개월|6개월|1년) [\d.~]+ · (\d[\d,]*)건[^·]*· ([^·]+?) \d[\d,]*건 기준(?: · ([^\n]+))?',txt):
      K.append((f'최근 {m.group(1)}',(moneys(m.group(3)) or [None])[0],'period',int(num(m.group(2))),moneys(m.group(4) or '')))
  elif tool=='price_check' and v.get('kind')=='comm': K=[('비교 기준(3.3㎡당 또는 총액)',[v.get('base_py'),v.get('base')],'any'),('차이 %',abs(v.get('diff_pct') or 0),'pct')]
  elif tool=='price_check': K=[('비교 기준',v.get('base'),'money')]
  elif tool=='acq_tax': K=[('취득세 합계',v.get('total'),'money')]
  elif tool=='loan_limit': K=[('대출 한도',v.get('max'),'money')]
  elif tool=='transfer_tax': K=[('양도세 합계',v.get('total'),'money')]
  elif tool=='trade_volume': K=[('최근 거래 수',v.get('now'),'cnt')]
  elif tool=='cy_scores':
    h=v.get('head',''); m=re.search(r'최저 (\d+)점.*최고 (\d+)점',h)
    if m: K=[('최저 가점',int(m.group(1)),'score'),('최고 가점',int(m.group(2)),'score')]
  if tool=='area_trades' and truth['call']['args'].get('kind') in('shop','building') and K:
    p3=[k for k in K if k[0]=='최근 3개월']; p1=[k for k in K if k[0]=='최근 1년']
    K=p3 if p3 and p3[0][3]>=5 else (p1 or K)   # 메인 결정 12/26: 상가 시세는 3개월 기본, 5건 미만이면 최근 1년
  return [k for k in K if k[1] is not None]
def check_key(K,a,a_ai=None):
  if not K: return None,[]
  miss=[]
  if K[0][2]=='period':
    hit=False
    for name,med,_,n,ppy in K:
      # 대표값 = '가운데값·중간값·중앙값·대표·시세' 표지가 붙은 금액만('참고로·가장 비싼·최근 계약 중' 금액 제외, 표지 없는 금액 제외)
      # 같은 기간 이름으로 표지 금액이 여러 곳에 나오면 모두 정답과 맞아야 통과 — 하나라도 다르면 '자체 모순'(메인 12/27: 화면·AI 같은 숫자)
      vals=[]; cnt=None   # (값, 종류: 'py' 3.3㎡당 | 'tot' 총액)
      for m in re.finditer(re.escape(name),a):
        if re.search(r'(\d+\s*~\s*\d+\s*㎡|㎡\s*(이하|초과|미만|이상)|면적대|평형대)[^.\n]{0,15}$',a[max(0,m.start()-30):m.start()]): continue   # '60~85㎡ 최근 3개월 중간값' = 면적 구간 값
        w=a[m.end():m.end()+110]
        for v,st,en in money_spans(w):
          pre=w[max(0,st-30):st]; post=w[en:en+12]
          if re.search(r'(참고로|가장\s*(비싼|싼|높은|낮은)|최근\s*계약\s*중|최고|최저|비싸게|싸게)[^\n]{0,25}$',pre): continue
          if re.search(r'(1년\s*전|직전|전년|지난해|같은\s*기간의?)[^\n]{0,20}$',pre) or re.match(r'\s*원?\s*(보다|과\s*비교|와\s*비교|대비|에서)',post): continue   # 비교 기준 값
          if re.search(r'(㎡\s*(이하|초과|미만|이상)|\d+\s*~\s*\d+\s*㎡|면적대|평형대|구간)[^\n]{0,25}$',pre): continue   # 면적 구간별 값
          if re.search(r'(가운데값|중간값|중앙값|대표|시세)[^\n]{0,15}$',w[max(0,st-20):st]):
            vals.append((v,'py' if '3.3㎡당' in w[max(0,st-25):st] else 'tot'))
            lc=cnts(w[max(0,st-40):en+25])
            if cnt is None and lc: cnt=lc[0]
            break
      if not vals: continue
      okv=lambda v,k: near(v,set(ppy)) if k=='py' else near(v,{med})
      bad=[(v,k) for v,k in vals if not okv(v,k)]
      same=[v for v,k in vals if k==(bad[0][1] if bad else 'tot')]
      if bad and len(same)>1 and any(okv(v,k) for v,k in vals if k==bad[0][1]): miss.append(f'{name} 대표값 자체 모순({", ".join(str(int(x)) for x in sorted(set(same)))} — 정답 {int(med)})')
      elif bad: miss.append(f'{name} 값 {int(bad[0][0])}≠{int(med) if bad[0][1]=="tot" else "/".join(str(int(x)) for x in ppy)}')
      elif cnt is not None and not near(cnt,{n},0): miss.append(f'{name} 건수 {int(cnt)}≠{n}')
      else: hit=True
    if not hit and not miss:   # 기간을 말하지 않음 → 어떤 기간의 가운데값과 건수가 함께 있어야
      t0=a_ai if a_ai is not None else a   # 대표값을 AI 글에서 말해야(화면 표에만 있으면 통과 아님 — 12/27)
      if any(near(x,{med}) for name,med,_,n,ppy in K for x in moneys(t0)) and any(n in cnts(t0) for name,med,_,n,ppy in K): hit=True
      else: miss.append('기간별 가운데값·건수 없음')
    return (hit and not miss),miss
  for name,val,kind in K:
    if kind=='any': ok=any(x is not None and near(x,set(moneys(a))) for x in val)
    elif kind=='money': ok=near(val,set(moneys(a)))
    elif kind=='cnt': ok=val in cnts(a)
    elif kind=='pct': ok=near(float(val),set(pcts(a)),0.02)
    else: ok=str(val)+'점' in a.replace(' 점','점')
    if not ok: miss.append(f'{name} {val} 없음')
  return (not miss),miss
res=[]
for c in RUN:
  cs=CASES[c['id']]; prev_out=[]; prev_out_txt=[]; qtxt=''; region=None; prev_ans=''; prevq=''; curb=0
  for i,t in enumerate(c['turns']):
    q=t['q']; qtxt+=' '+q; a=answer(t) if 'rows' in t else ''
    CUT=re.compile(r'(기간별 거래 수·중간값|최근 계약 \d+건|거래 \d+건 \(|낮은 거래 \d+건|높은 거래 \d+건|높은 동 \d+곳|낮은 동 \d+곳|순위·대상|^취득세 계산|^대출 한도 계산|^양도소득세 계산|^기준 |^근거 |다른 기간 보기|^계약일\t|후보 \d+곳|청약 진행·예정 공고|단지\t단계)')
    L=a.split('\n'); k=next((ii for ii,l in enumerate(L) if CUT.search(l.strip())),len(L))
    a_txt='\n'.join(l for l in L[:k] if '\t' not in l)   # AI 가 쓴 글(화면이 붙이는 표·카드 앞까지)
    a_txt=re.sub(r'(\d)\s*천\s*만', r'\g<1>000만', a_txt)   # '3억 5천만 원' = 3억 5000만(3회차 — 쌍 차이 허용을 없애며 생긴 거짓 실패 막기)
    truth=TR.get(c['id'],[])[i] if i<len(TR.get(c['id'],[])) else None   # 비교 세트(g··)는 정답 없음
    io=tool_io(t.get('bodies',[]))
    chk={}; why=[]
    asked=bool(ASK.search(a_txt)) and len(moneys(a_txt))<=1
    # 지역 추적: 질문에 시·군·구가 나오면 그 지역으로 좁힘(앞 턴 지역 유지)
    qs=SGG.findall(q)
    if qs: region=qs[-1].replace('시','') if qs[-1].endswith('시') and len(qs[-1])>2 else qs[-1]
    elif region is None:
      region={'서울 강남구':'강남','광주':'광주','대전':'대전'}.get(cs['region']) or (SGG.findall(cs['region']) or [cs['region']])[-1]
    # 1 숫자 일치(핵심 숫자 모두)
    if truth and truth.get('ok') and not asked:
      qctx=q if re.search(r'전세|월세|수익률|시세|취득세|대출|양도세|가점|거래량|얼마',q) else (prevq+' '+q)
      K=key_figs(truth,qctx); ok,miss=check_key(K,a,a_txt)
      if ok is not None:
        chk['숫자일치']=ok
        if not ok: why.append('핵심 숫자: '+'; '.join(miss[:3]))
    # 2 조건 유지(모든 턴)
    bad=[]
    if a and not asked and region and cs['intent'] not in('세금','실거주대출') and not re.search(r'취득세|양도세|대출|주택 수|공시지가',q):
      rg=region.replace('구','').replace('군','') if len(region)>2 else region
      alt=[]
      if cs.get('danji'):
        dj=json.load(open('danji.json')).get(cs['danji'],{}); alt=[dj.get('apt',''),dj.get('dong','')]
      if cs['id'] in('r2',): alt=['은마','대치']
      if cs.get('region_tok'): alt=alt+cs['region_tok']; rg=cs['region_tok'][0] if not qs else rg
      if rg not in a and not any(x and x in a for x in alt): bad.append(f'지역({region}) 없음')
    for f in cs.get('forbid',[]):
      if f in a and not asked: bad.append(f'금지어 {f}')
    for k,lst in (cs.get('forbid_turn') or {}).items():
      if int(k)==i+1:
        for f in lst:
          if f in a: bad.append(f'앞 턴 조건 이탈({f})')
    qa=moneys(q)+kornum(q)
    if qa: curb=qa[-1]
    b=curb if curb else (cs.get('budget') or 0)
    for v,s0,e0 in money_spans(a_txt):
      tail=a_txt[e0:e0+12]; head=a_txt[max(0,s0-20):s0]
      if re.match(r'\s*(원\s*)?(이하|이내|까지|안쪽)',tail) and b and not near(v,{b}) and not ROLE_OTHER.search(head+tail) and v not in moneys(qtxt)+kornum(qtxt):
        bad.append(f'예산 조건 바뀜({int(v)}만 이하)')
    if cs['type'] in TYW and i==0 and a and not asked and cs['intent'] not in('청약','세금','실거주대출') and not re.search(TYW[cs['type']],a): bad.append('종류 단어 없음')
    # 음성 금액
    if VOICE.search(q) and kornum(q) and not asked:
      vv=kornum(q)[0]
      if not near(vv,set(moneys(a))): bad.append(f'음성 금액({int(vv)}만) 반영 안 됨')
    if VOICE.search(q) and re.search(r"['‘\"]?이옥['’\"]?(이라는|이란|라는)|이름", a) and '이옥' in a: bad.append('음성 금액을 이름으로 읽음')
    if VOICE.search(q) and asked and re.search(r'가격|금액|얼마',a_txt): bad.append('음성 금액을 다시 물음')
    # 앞 목록 문맥('그중'·'거기'·'첫 번째')
    if re.search(r'그중|그 중|거기|그 단지|첫 번째|제일 싼|제일 비싼',q) and prev_ans:
      prev_names=set(re.findall(r'([가-힣A-Za-z0-9]{2,}(?:아파트|오피스텔|빌라|타워|파크|자이|힐스테이트|푸르지오|래미안|아이파크|e편한세상|단지|\d단지))',prev_ans))
      cur_names=set(re.findall(r'([가-힣A-Za-z0-9]{2,}(?:아파트|오피스텔|빌라|타워|파크|자이|힐스테이트|푸르지오|래미안|아이파크|e편한세상|단지|\d단지))',a_txt))
      if prev_names and cur_names and not (cur_names & prev_names): bad.append('앞 목록 밖 대상('+','.join(list(cur_names)[:2])+')')
    chk['조건유지']=not bad; why+=bad
    # 3 자기모순
    per=defaultdict(set)
    for m in re.finditer(r'최근\s*(\d+)\s*(개월|년)[^\n]{0,60}?(가운데|중간)값[^\n]{0,20}?(\d[\d,]*(?:\.\d+)?\s*억(?:\s*\d[\d,]*\s*만)?|\d[\d,]*\s*만)',a):
      per[m.group(1)+m.group(2)].add(moneys(m.group(4))[0])
    jr={round(float(x),1) for x in re.findall(r'전세가율[^\d\n]{0,12}(\d+(?:\.\d+)?)\s*%',a_txt)}
    contra=[k for k,v in per.items() if len(v)>1]
    chk['자기모순없음']=not contra and len(jr)<=1
    if contra: why.append('같은 기간 다른 값 '+','.join(contra))
    if len(jr)>1: why.append(f'전세가율 여러 값 {sorted(jr)}')
    # 4 구 규칙 개입(v2만, 섞이면 실패)
    tr=t.get('trace')
    if not V1:
      nv,nl=t.get('n_v2',0),t.get('n_legacy',0)
      chk['v2단일경로']= nv>0 and nl==0
      if not chk['v2단일경로']: why.append(f'경로: v2 요청 {nv} · 예전 요청 {nl}' + (' (화면 규칙 답)' if nv==0 and nl==0 else ''))
    # 4-1 도구 실패 회피
    failed=[x['name'] for x in io if x['out'].startswith('{"ok":false')]
    dodge=bool(failed) and bool(re.search(r'알 수 없|확인할 수 없|특정할 수 없|찾지 못|자료가 없|확인되지 않',a_txt)) and not moneys(a_txt) and not asked
    chk['실패회피없음']=not dodge
    if dodge: why.append('도구 실패 뒤 회피 답('+','.join(failed)+')')
    # 5 근거 있는 숫자 — 이번·앞 턴 도구 결과 + 질문만(대화 기록·화면 표·합차 빼고, 매매−전세 같은 두 값 차이만 허용)
    outs=' '.join(x['out'] for x in io)
    G=set(moneys(outs))|set(jsonnums(outs))|set(moneys(qtxt))|set(kornum(qtxt))|set(prev_out)
    ung=[]
    cur=sorted(x for x in set(moneys(outs))|set(jsonnums(outs))|set(kornum(qtxt))|set(moneys(qtxt)) if 100<=x<=1e7)[:300]
    for v,s0,e0 in money_spans(a_txt):
      if v<100 or near(v,G): continue
      if re.match(r'\s*대', a_txt[e0:e0+2]) and any(v<=x<v+(10000 if v>=10000 else 1000) for x in G): continue   # '2억대' = 2억 이상 3억 미만 값이 도구에 있으면 인정
      # 3회차(ChatGPT #612 13:37Z): 모든 쌍 차이를 허용하지 않고, '차이·갭·차액' 문장에서 두 값 중 하나가 답에 함께 나올 때만 차로 인정
      st=max(a_txt.rfind('.',0,s0),a_txt.rfind('\n',0,s0))+1; en=min([x for x in (a_txt.find('.',e0),a_txt.find('\n',e0)) if x>=0] or [len(a_txt)])
      if DQM.diff_ok(v,a_txt[st:en],cur,a_txt): continue
      ung.append(v)
    chk['근거있는숫자']=not ung
    if ung: why.append('근거 없는 금액 '+','.join(str(int(v)) for v in ung[:4]))
    # 5-1 근거 세부: 단지·행 결합 · %p 역할 · 근거 없는 %(ChatGPT #612 13:37Z — 행 ID·지표 단위로 대조)
    if a and not asked:
      gd=DQM.ground_detail(a_txt,a,outs+' '+' '.join(prev_out_txt))
      chk['근거세부']=not gd
      if gd: why.append('근거 세부: '+'; '.join(gd[:2]))
    # 6 기준일
    if truth and truth.get('ok') and truth['call']['tool'] in('area_trades','recent_trades') and not asked and a:
      KD=dates(truth['json']); ad=dates(a)
      if KD:
        mx=max(KD); chk['기준일']=mx in ad
        if not chk['기준일']: why.append(f'기준일 {mx} 없음'+(f'(답 {sorted(ad)[-1]})' if ad else ''))
    # 7 3.3㎡당
    u=re.sub(r'\(\s*(?:전용\s*)?㎡당[^)]*\)','',a)
    bad33=bool(re.search(r'평당',u)) or bool(re.search(r'(?<!3\.3)(?<!3\.3 )(㎡|m²|제곱미터)\s*당',u))
    chk['3.3㎡당']=not bad33
    if bad33: why.append('㎡당/평당 표기')
    # 8 화면 대조
    sc=(cs.get('screen') or [None]*9)[i] if cs.get('screen') else None
    if sc and SCR and not asked:
      r=SCR.get(cs.get('danji')) or {}
      if sc=='mine':
        tt=(r.get('mine') or '').replace('\u2060',''); m=re.search(r'최근 시세[^\n]*\n([^\n]+)',tt); n=re.search(r'최근 3개월 거래\n(\d+)건',tt)
        if m:
          okk=near((moneys(m.group(1)) or [0])[0],set(moneys(a))) and (not n or int(n.group(1)) in cnts(a))
          chk['화면일치']=okk
          if not okk: why.append('내 집 화면과 다름('+m.group(1).strip()+(f' · {n.group(1)}건' if n else '')+')')
      else:
        tt=(list((r.get('check') or {}).values()) or [''])[0].replace('\u2060',''); m=re.search(r'비교 기준\n([^\n]+)',tt); vd=re.search(r'약 (\d+)% (높|낮)',tt)
        if m:
          okk=near((moneys(m.group(1)) or [0])[0],set(moneys(a))) or bool(vd and (vd.group(1)+'%') in a)
          chk['화면일치']=okk
          if not okk: why.append('매물 가격 확인 화면과 다름(비교 기준 '+m.group(1).strip()+(f' · {vd.group(1)}% {vd.group(2)}음' if vd else '')+')')
    # 8-1 비교 문장·정렬(ChatGPT #612 요청 — g03 '가장 넓다' 문장 ↔ 표, '높은 순' 목록 순서·중복). 정확성이라 통과 조건에 넣음
    if a and not asked:
      bd,nn=DQM.cmp_check(a_txt,a)
      if nn or bd:
        chk['비교정렬']=not bd
        if bd: why.append('비교·정렬: '+'; '.join(bd[:2]))
    # 9 대화 품질(대표 12/26 — 대화는 ChatGPT처럼, 숫자는 집예보). 기본은 따로 셈 · DQ_GATE=1 이면 통과 조건에 넣음
    dqr=DQM.dq(q, a_txt, t, asked=asked, ground_ok=chk.get('근거있는숫자'), ctxq=' '.join(x for x in cs['qs'][:i]), a_all=a) if a else None
    ok_num=all(v for v in chk.values()) and bool(a)   # 숫자만 합격(대화 품질 빼고)
    rg=(cs.get('reg') or {}).get(str(i+1))
    if rg and a:   # 고정 회귀(g01 꼬마빌딩·g03 면적 비교 문장 등)
      rb=DQM.reg_check(rg,a_txt,a,chk,dqr,io); chk['고정회귀']=not rb
      if rb: why.append('고정 회귀: '+'; '.join(rb[:3]))
      ok_num=ok_num and not rb
    if dqr and os.environ.get('DQ_GATE','1')=='1':   # 3회차부터 기본으로 대화 품질을 합격 조건에(ChatGPT #612 13:37Z) — 끄려면 DQ_GATE=0
      chk['대화품질']=dqr['ok']
      if not dqr['ok']: why.append('대화 품질: '+'; '.join(dqr['why'][:3]))
    ok=all(v for v in chk.values()) and bool(a)
    if not a: why.append('답 없음')
    won=(tr or {}).get('won',0) if isinstance(tr,dict) else 0
    res.append({'id':c['id'],'turn':i+1,'sido':cs['sido'],'type':cs['type'],'intent':cs['intent'],'tier':cs.get('tier','-'),'q':q,'ok':ok,'asked':asked,'chk':chk,'why':why,'won':won,
                'dq':dqr,'ok_num':ok_num,'tools':[x['name'] for x in io],'args':[x['args'] for x in io][:6],'sec':t.get('sec'),'a':a})
    prev_out+=list(set(moneys(outs))|set(jsonnums(outs))); prev_out_txt.append(outs[:20000]); prev_ans=a; prevq=q
for r in res: r['ik']=r['intent'] if r['id'][0]=='s' else ({'qa':'QX-A','qb':'QX-B'}.get(r['id'][:2]) or {'m':'연속','r':'대표','d':'단지+화면','l':'저통과 보강','c':'연속5~10','g':'ChatGPT 비교'}.get(r['id'][0],'기타'))
json.dump(res,open(OUT,'w'),ensure_ascii=False,indent=1)
def rate(rows): n=len(rows); p=sum(r['ok'] for r in rows); return f'{p}/{n} ({round(p*100/max(n,1))}%)'
print('숫자만 합격',f"{sum(r['ok_num'] for r in res)}/{len(res)} ({round(sum(r['ok_num'] for r in res)*100/max(1,len(res)))}%)",'· 대화 품질 포함 합격(DQ_GATE='+os.environ.get('DQ_GATE','1')+')',rate(res))
print('전체',rate(res),'· 비용',round(sum(r['won'] or 0 for r in res),1),'원 · 턴',len(res))
for key in ['type','ik','tier','sido']:
  g=defaultdict(list)
  for r in res: g[r[key]].append(r)
  print('['+key+']',' · '.join(f'{k} {rate(v)}' for k,v in g.items()))
ck=defaultdict(lambda:[0,0])
for r in res:
  for k,v in r['chk'].items(): ck[k][0]+=v; ck[k][1]+=1
print('[항목]',' · '.join(f'{k} {a}/{b}' for k,(a,b) in ck.items()))
# 대화 품질 요약(따로 셈 — 기존 8항목 통과율과 섞지 않음)
dd=[r for r in res if r.get('dq')]
if dd:
  it=defaultdict(lambda:[0,0])
  for r in dd:
    for k,v in r['dq']['items'].items():
      if v is not None: it[k][0]+=bool(v); it[k][1]+=1
  print('[대화 품질] 통과',sum(r['dq']['ok'] for r in dd),'/',len(dd),f"({round(sum(r['dq']['ok'] for r in dd)*100/len(dd))}%) · 평균 점수",round(sum(r['dq']['score'] for r in dd)/len(dd)),'· 기존+대화 품질 모두 통과',sum(1 for r in dd if r['ok'] and r['dq']['ok']),'/',len(res))
  print('[대화 품질 항목]',' · '.join(f'{k} {a}/{b}' for k,(a,b) in sorted(it.items())))
  op=[r for r in dd if r['dq']['open']]
  if op: print('[열린 질문(순위·추천·투자)]',len(op),'턴 · 대화 품질 통과',sum(r['dq']['ok'] for r in op),'· 평균 점수',round(sum(r['dq']['score'] for r in op)/len(op)))
rr=[r for r in res if 'reg' in (CASES[r['id']].get('reg') or {}) or str(r['turn']) in (CASES[r['id']].get('reg') or {})]
if rr: print('[고정 회귀]',' · '.join(f"{r['id']}-{r['turn']} {'통과' if r['chk'].get('고정회귀',True) and r['chk'].get('비교정렬',True) else '실패'}" for r in rr))
